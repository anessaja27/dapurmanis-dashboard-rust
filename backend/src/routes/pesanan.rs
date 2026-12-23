use axum::extract::rejection::JsonRejection;
use axum::{Extension, Json};
use serde_json::{json, Value};

use crate::auth::Session;
use crate::error::{mysql_errno, ApiPath, AppError};
use crate::models::{AntreanItem, PesananRow, StatusUpdate};

pub const STATUS_PESANAN: &[&str] = &[
    "Menunggu Konfirmasi",
    "Diproses Dapur",
    "Siap Dikirim/Diambil",
    "Selesai",
    "Dibatalkan",
];

/// GET /api/antrean (view `v_antrean_dapur`) — admin, kasir, baker.
pub async fn list_antrean(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<AntreanItem>>, AppError> {
    session.require_any(&["view_all", "view_antrean"])?;
    let rows: Vec<AntreanItem> = sqlx::query_as(
        "SELECT id_pesanan, no_order, tanggal_kirim, waktu_kirim, opsi_pengiriman, catatan_pesanan, status_pesanan \
         FROM v_antrean_dapur ORDER BY tanggal_kirim ASC, id_pesanan DESC",
    )
    .fetch_all(&session.pool)
    .await?;
    Ok(Json(rows))
}

/// GET /api/pesanan — semua pesanan + nama pembeli (admin & kasir).
pub async fn list_pesanan(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<PesananRow>>, AppError> {
    session.require("view_all")?;
    let rows: Vec<PesananRow> = sqlx::query_as(
        "SELECT ps.*, COALESCE(pl.nama_pelanggan, 'Walk-in Guest') AS nama_pembeli \
         FROM pesanan ps LEFT JOIN pelanggan pl ON ps.id_pelanggan = pl.id_pelanggan \
         ORDER BY ps.id_pesanan DESC",
    )
    .fetch_all(&session.pool)
    .await?;
    Ok(Json(rows))
}

/// PATCH /api/pesanan/:id/status
/// - admin (`update_status`): UPDATE langsung ke tabel `pesanan` (trigger mencatat log).
/// - baker (`update_status_antrean`): UPDATE melalui view `v_antrean_dapur` sesuai grant MySQL.
/// - kasir: 403.
pub async fn update_status(
    Extension(session): Extension<Session>,
    ApiPath(id): ApiPath<i64>,
    body: Result<Json<StatusUpdate>, JsonRejection>,
) -> Result<Json<Value>, AppError> {
    let Json(body) = body?;
    let status = body.status_pesanan.trim().to_string();
    if !STATUS_PESANAN.contains(&status.as_str()) {
        return Err(AppError::BadRequest(format!(
            "Status pesanan tidak valid: '{}'.",
            body.status_pesanan
        )));
    }

    if session.can("update_status") {
        let current: Option<String> =
            sqlx::query_scalar("SELECT status_pesanan FROM pesanan WHERE id_pesanan = ?")
                .bind(id)
                .fetch_optional(&session.pool)
                .await?;
        let current = current.ok_or_else(|| {
            AppError::NotFound(format!("Pesanan #{id} tidak ditemukan."))
        })?;

        if current != status {
            sqlx::query("UPDATE pesanan SET status_pesanan = ? WHERE id_pesanan = ?")
                .bind(&status)
                .bind(id)
                .execute(&session.pool)
                .await?;
        }

        Ok(Json(json!({
            "message": format!("Status pesanan #{id} diubah menjadi '{status}'."),
            "id_pesanan": id,
            "status_pesanan": status,
        })))
    } else if session.can("update_status_antrean") {
        // Baker hanya bisa mengakses/mengubah baris yang ada di view antrean aktif.
        let current: Option<String> = sqlx::query_scalar(
            "SELECT status_pesanan FROM v_antrean_dapur WHERE id_pesanan = ?",
        )
        .bind(id)
        .fetch_optional(&session.pool)
        .await?;
        let current = current.ok_or_else(|| {
            AppError::NotFound(format!("Pesanan #{id} tidak ada di antrean aktif."))
        })?;

        if current != status {
            if let Err(err) = sqlx::query(
                "UPDATE v_antrean_dapur SET status_pesanan = ? WHERE id_pesanan = ?",
            )
            .bind(&status)
            .bind(id)
            .execute(&session.pool)
            .await
            {
                let number = mysql_errno(&err);
                eprintln!("[baker-status-update] id={} errno={:?} err={}", id, number, err);
                return match number {
                    Some(1044) | Some(1142) | Some(1143) => Err(AppError::Forbidden(
                        "MySQL menolak perubahan status melalui view v_antrean_dapur untuk role Baker."
                            .to_string(),
                    )),
                    Some(1369) => Err(AppError::Conflict(
                        "Status baru ditolak CHECK OPTION view v_antrean_dapur untuk role Baker."
                            .to_string(),
                    )),
                    _ => Err(AppError::Forbidden(
                        "MySQL menolak perubahan status melalui view v_antrean_dapur untuk role Baker."
                            .to_string(),
                    )),
                };
            }
        }

        Ok(Json(json!({
            "message": format!("Status pesanan #{id} diubah menjadi '{status}'."),
            "id_pesanan": id,
            "status_pesanan": status,
        })))
    } else {
        Err(AppError::Forbidden(
            "Anda tidak memiliki izin untuk mengubah status pesanan.".to_string(),
        ))
    }
}
