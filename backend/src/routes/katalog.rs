use axum::extract::rejection::JsonRejection;
use axum::{Extension, Json};
use rust_decimal::Decimal;
use serde_json::{json, Value};

use crate::auth::Session;
use crate::error::{ApiPath, AppError};
use crate::models::{KatalogItem, VarianUpdate};

/// GET /api/katalog
/// - admin & kasir (`view_all`): seluruh kolom `v_katalog_lengkap`.
/// - baker (`update_stok`): hanya kolom yang diizinkan grant MySQL
///   (id_varian, id_produk, nama_porsi, stok); kolom lain null.
pub async fn list(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<KatalogItem>>, AppError> {
    let items: Vec<KatalogItem> = if session.can("view_all") {
        sqlx::query_as(
            "SELECT nama_kategori, id_produk, nama_produk, id_varian, kode_porsi, nama_porsi, \
                    harga_modal, harga_jual, margin_keuntungan, stok \
             FROM v_katalog_lengkap ORDER BY id_produk ASC, id_varian ASC",
        )
        .fetch_all(&session.pool)
        .await?
    } else if session.can("update_stok") {
        sqlx::query_as(
            "SELECT id_varian, id_produk, \
                    CAST(NULL AS CHAR) AS nama_kategori, \
                    CAST(NULL AS CHAR) AS nama_produk, \
                    CAST(NULL AS CHAR) AS kode_porsi, \
                    nama_porsi, \
                    CAST(NULL AS DECIMAL(12,2)) AS harga_modal, \
                    CAST(NULL AS DECIMAL(12,2)) AS harga_jual, \
                    CAST(NULL AS DECIMAL(12,2)) AS margin_keuntungan, \
                    stok \
             FROM varian_porsi ORDER BY id_produk ASC, id_varian ASC",
        )
        .fetch_all(&session.pool)
        .await?
    } else {
        return Err(AppError::Forbidden(
            "Anda tidak memiliki hak akses untuk melihat katalog.".to_string(),
        ));
    };

    Ok(Json(items))
}

fn validate_stok(stok: i64) -> Result<i32, AppError> {
    if stok < 0 {
        return Err(AppError::BadRequest(
            "Stok tidak boleh negatif.".to_string(),
        ));
    }
    if stok > i32::MAX as i64 {
        return Err(AppError::BadRequest(
            "Stok terlalu besar.".to_string(),
        ));
    }
    Ok(stok as i32)
}

/// PATCH /api/varian/:id
/// - admin (`update_varian`): boleh ubah harga_modal, harga_jual, stok.
/// - baker (`update_stok`): hanya stok.
/// - kasir: 403.
pub async fn update_varian(
    Extension(session): Extension<Session>,
    ApiPath(id): ApiPath<i64>,
    body: Result<Json<VarianUpdate>, JsonRejection>,
) -> Result<Json<Value>, AppError> {
    let Json(body) = body?;

    if body.harga_modal.is_none() && body.harga_jual.is_none() && body.stok.is_none() {
        return Err(AppError::BadRequest(
            "Tidak ada perubahan yang dikirim.".to_string(),
        ));
    }

    if session.can("update_varian") {
        // Admin: ambil nilai lama untuk merge field yang tidak dikirim.
        let current: Option<(Decimal, Decimal, i32)> = sqlx::query_as(
            "SELECT harga_modal, harga_jual, stok FROM varian_porsi WHERE id_varian = ?",
        )
        .bind(id)
        .fetch_optional(&session.pool)
        .await?;
        let (cur_modal, cur_jual, cur_stok) = current.ok_or_else(|| {
            AppError::NotFound(format!("Varian #{id} tidak ditemukan."))
        })?;

        let harga_modal = body.harga_modal.unwrap_or(cur_modal);
        let harga_jual = body.harga_jual.unwrap_or(cur_jual);
        let stok = match body.stok {
            Some(s) => validate_stok(s)?,
            None => cur_stok,
        };

        if harga_modal < Decimal::ZERO {
            return Err(AppError::BadRequest(
                "Harga modal tidak boleh negatif.".to_string(),
            ));
        }
        if harga_jual <= Decimal::ZERO {
            return Err(AppError::BadRequest(
                "Harga jual harus lebih dari 0.".to_string(),
            ));
        }

        sqlx::query(
            "UPDATE varian_porsi SET harga_modal = ?, harga_jual = ?, stok = ? WHERE id_varian = ?",
        )
        .bind(harga_modal)
        .bind(harga_jual)
        .bind(stok)
        .bind(id)
        .execute(&session.pool)
        .await?;

        Ok(Json(json!({
            "message": format!("Harga & stok varian ID #{id} berhasil diperbarui!"),
            "id_varian": id,
        })))
    } else if session.can("update_stok") {
        // Baker: hanya stok yang boleh diubah (kolom lain ditolak).
        if body.harga_modal.is_some() || body.harga_jual.is_some() {
            return Err(AppError::Forbidden(
                "Role Baker hanya diizinkan mengubah stok varian.".to_string(),
            ));
        }
        let stok_raw = body.stok.ok_or_else(|| {
            AppError::BadRequest("Field stok wajib diisi.".to_string())
        })?;
        let stok = validate_stok(stok_raw)?;

        let exists: Option<i64> =
            sqlx::query_scalar("SELECT id_varian FROM varian_porsi WHERE id_varian = ?")
                .bind(id)
                .fetch_optional(&session.pool)
                .await?;
        if exists.is_none() {
            return Err(AppError::NotFound(format!(
                "Varian #{id} tidak ditemukan."
            )));
        }

        sqlx::query("UPDATE varian_porsi SET stok = ? WHERE id_varian = ?")
            .bind(stok)
            .bind(id)
            .execute(&session.pool)
            .await?;

        Ok(Json(json!({
            "message": format!("Stok varian ID #{id} berhasil diperbarui!"),
            "id_varian": id,
        })))
    } else {
        Err(AppError::Forbidden(
            "Anda tidak memiliki izin untuk mengubah varian.".to_string(),
        ))
    }
}
