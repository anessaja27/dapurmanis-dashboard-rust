use axum::extract::rejection::JsonRejection;
use axum::http::StatusCode;
use axum::{Extension, Json};
use rust_decimal::Decimal;
use serde_json::{json, Value};

use crate::auth::Session;
use crate::error::{mysql_errno, ApiPath, AppError};
use crate::models::{CreateVoucher, UpdateVoucher, Voucher, VoucherData};

fn validate_voucher(d: VoucherData) -> Result<VoucherData, AppError> {
    let kode = d.kode_voucher.trim().to_uppercase();
    if kode.is_empty() {
        return Err(AppError::BadRequest("Kode voucher wajib diisi.".to_string()));
    }
    if kode.chars().count() > 30 {
        return Err(AppError::BadRequest(
            "Kode voucher maksimal 30 karakter.".to_string(),
        ));
    }
    if kode.chars().any(|c| c.is_whitespace()) {
        return Err(AppError::BadRequest(
            "Kode voucher tidak boleh mengandung spasi.".to_string(),
        ));
    }

    let judul = d.judul_promo.trim().to_string();
    if judul.is_empty() {
        return Err(AppError::BadRequest("Judul promo wajib diisi.".to_string()));
    }
    if judul.chars().count() > 100 {
        return Err(AppError::BadRequest(
            "Judul promo maksimal 100 karakter.".to_string(),
        ));
    }

    let badge_teks = d.badge_teks.trim().to_string();
    if badge_teks.is_empty() {
        return Err(AppError::BadRequest("Teks badge wajib diisi.".to_string()));
    }
    if badge_teks.chars().count() > 30 {
        return Err(AppError::BadRequest(
            "Teks badge maksimal 30 karakter.".to_string(),
        ));
    }

    let badge_class = d.badge_class.trim().to_string();
    let badge_class = if badge_class.is_empty() {
        "badge-diskon".to_string()
    } else if badge_class.chars().count() > 30 {
        return Err(AppError::BadRequest(
            "Class badge maksimal 30 karakter.".to_string(),
        ));
    } else {
        badge_class
    };

    let icon_promo = d.icon_promo.trim().to_string();
    let icon_promo = if icon_promo.is_empty() {
        "🎟️".to_string()
    } else if icon_promo.chars().count() > 10 {
        return Err(AppError::BadRequest(
            "Ikon promo maksimal 10 karakter.".to_string(),
        ));
    } else {
        icon_promo
    };

    let deskripsi = d.deskripsi_promo.trim().to_string();
    if deskripsi.chars().count() > 255 {
        return Err(AppError::BadRequest(
            "Deskripsi promo maksimal 255 karakter.".to_string(),
        ));
    }

    let tipe = d.tipe_potongan.trim().to_lowercase();
    if !matches!(tipe.as_str(), "persen" | "potongan" | "ongkir") {
        return Err(AppError::BadRequest(
            "Tipe potongan harus 'persen', 'potongan', atau 'ongkir'.".to_string(),
        ));
    }

    if d.nilai_potongan <= Decimal::ZERO {
        return Err(AppError::BadRequest(
            "Nilai potongan harus lebih dari 0.".to_string(),
        ));
    }
    if tipe == "persen" && d.nilai_potongan > Decimal::from(100) {
        return Err(AppError::BadRequest(
            "Nilai potongan persen maksimal 100.".to_string(),
        ));
    }
    if d.min_belanja < Decimal::ZERO {
        return Err(AppError::BadRequest(
            "Minimum belanja tidak boleh negatif.".to_string(),
        ));
    }
    if d.kuota < 0 {
        return Err(AppError::BadRequest(
            "Kuota tidak boleh negatif.".to_string(),
        ));
    }
    if d.tgl_berakhir < d.tgl_mulai {
        return Err(AppError::BadRequest(
            "Tanggal berakhir tidak boleh lebih awal dari tanggal mulai.".to_string(),
        ));
    }

    let status = match d.status_voucher.trim().to_lowercase().as_str() {
        "aktif" => "Aktif".to_string(),
        "nonaktif" => "Nonaktif".to_string(),
        _ => {
            return Err(AppError::BadRequest(
                "Status voucher harus 'Aktif' atau 'Nonaktif'.".to_string(),
            ));
        }
    };

    Ok(VoucherData {
        kode_voucher: kode,
        judul_promo: judul,
        badge_teks,
        badge_class,
        icon_promo,
        deskripsi_promo: deskripsi,
        tipe_potongan: tipe,
        nilai_potongan: d.nilai_potongan,
        min_belanja: d.min_belanja,
        kuota: d.kuota,
        tgl_mulai: d.tgl_mulai,
        tgl_berakhir: d.tgl_berakhir,
        status_voucher: status,
    })
}

/// GET /api/voucher — daftar voucher + status_otomatis (admin & kasir).
pub async fn list(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<Voucher>>, AppError> {
    session.require("view_all")?;
    let rows: Vec<Voucher> = sqlx::query_as(
        "SELECT *, \
            CASE \
                WHEN status_voucher = 'Nonaktif' THEN 'Nonaktif Manual' \
                WHEN kuota <= 0 THEN 'Kuota Habis' \
                WHEN CURDATE() < tgl_mulai THEN 'Belum Mulai' \
                WHEN CURDATE() > tgl_berakhir THEN 'Kedaluwarsa (Expired)' \
                ELSE 'Aktif Berjalan' \
            END AS status_otomatis \
         FROM voucher_promo ORDER BY id_voucher ASC",
    )
    .fetch_all(&session.pool)
    .await?;
    Ok(Json(rows))
}

/// POST /api/voucher — tambah voucher (admin).
pub async fn create(
    Extension(session): Extension<Session>,
    body: Result<Json<CreateVoucher>, JsonRejection>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    session.require("manage_voucher")?;
    let Json(body) = body?;

    let data = validate_voucher(VoucherData {
        kode_voucher: body.kode_voucher,
        judul_promo: body.judul_promo,
        badge_teks: body.badge_teks,
        badge_class: body.badge_class.unwrap_or_else(|| "badge-diskon".to_string()),
        icon_promo: body.icon_promo.unwrap_or_else(|| "🎟️".to_string()),
        deskripsi_promo: body.deskripsi_promo.unwrap_or_default(),
        tipe_potongan: body.tipe_potongan,
        nilai_potongan: body.nilai_potongan,
        min_belanja: body.min_belanja.unwrap_or(Decimal::ZERO),
        kuota: body.kuota.unwrap_or(50),
        tgl_mulai: body.tgl_mulai,
        tgl_berakhir: body.tgl_berakhir,
        status_voucher: body.status_voucher.unwrap_or_else(|| "Aktif".to_string()),
    })?;

    let result = sqlx::query(
        "INSERT INTO voucher_promo \
         (kode_voucher, judul_promo, badge_teks, badge_class, icon_promo, deskripsi_promo, \
          tipe_potongan, nilai_potongan, min_belanja, kuota, tgl_mulai, tgl_berakhir, status_voucher) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&data.kode_voucher)
    .bind(&data.judul_promo)
    .bind(&data.badge_teks)
    .bind(&data.badge_class)
    .bind(&data.icon_promo)
    .bind(&data.deskripsi_promo)
    .bind(&data.tipe_potongan)
    .bind(data.nilai_potongan)
    .bind(data.min_belanja)
    .bind(data.kuota)
    .bind(data.tgl_mulai)
    .bind(data.tgl_berakhir)
    .bind(&data.status_voucher)
    .execute(&session.pool)
    .await;

    match result {
        Ok(res) => Ok((
            StatusCode::CREATED,
            Json(json!({
                "message": format!(
                    "Voucher baru '{}' (Berlaku: {} s/d {}) berhasil ditambahkan!",
                    data.kode_voucher, data.tgl_mulai, data.tgl_berakhir
                ),
                "id_voucher": res.last_insert_id() as i64,
            })),
        )),
        Err(err) if mysql_errno(&err) == Some(1062) => Err(AppError::Conflict(
            format!("Kode voucher '{}' sudah digunakan.", data.kode_voucher),
        )),
        Err(err) => Err(err.into()),
    }
}

/// PUT /api/voucher/:id — update voucher (admin). Field yang tidak dikirim memakai nilai lama.
pub async fn update(
    Extension(session): Extension<Session>,
    ApiPath(id): ApiPath<i64>,
    body: Result<Json<UpdateVoucher>, JsonRejection>,
) -> Result<Json<Value>, AppError> {
    session.require("manage_voucher")?;
    let Json(body) = body?;

    let existing: Option<Voucher> = sqlx::query_as(
        "SELECT *, \
            CASE \
                WHEN status_voucher = 'Nonaktif' THEN 'Nonaktif Manual' \
                WHEN kuota <= 0 THEN 'Kuota Habis' \
                WHEN CURDATE() < tgl_mulai THEN 'Belum Mulai' \
                WHEN CURDATE() > tgl_berakhir THEN 'Kedaluwarsa (Expired)' \
                ELSE 'Aktif Berjalan' \
            END AS status_otomatis \
         FROM voucher_promo WHERE id_voucher = ?",
    )
    .bind(id)
    .fetch_optional(&session.pool)
    .await?;
    let existing = existing.ok_or_else(|| {
        AppError::NotFound(format!("Voucher #{id} tidak ditemukan."))
    })?;

    let data = validate_voucher(VoucherData {
        kode_voucher: body.kode_voucher.unwrap_or(existing.kode_voucher),
        judul_promo: body.judul_promo.unwrap_or(existing.judul_promo),
        badge_teks: body.badge_teks.unwrap_or(existing.badge_teks),
        badge_class: body.badge_class.unwrap_or(existing.badge_class),
        icon_promo: body.icon_promo.unwrap_or(existing.icon_promo),
        deskripsi_promo: body.deskripsi_promo.unwrap_or(existing.deskripsi_promo),
        tipe_potongan: body.tipe_potongan.unwrap_or(existing.tipe_potongan),
        nilai_potongan: body.nilai_potongan.unwrap_or(existing.nilai_potongan),
        min_belanja: body.min_belanja.unwrap_or(existing.min_belanja),
        kuota: body.kuota.unwrap_or(existing.kuota),
        tgl_mulai: body.tgl_mulai.unwrap_or(existing.tgl_mulai),
        tgl_berakhir: body.tgl_berakhir.unwrap_or(existing.tgl_berakhir),
        status_voucher: body.status_voucher.unwrap_or(existing.status_voucher),
    })?;

    let result = sqlx::query(
        "UPDATE voucher_promo SET \
            kode_voucher = ?, judul_promo = ?, badge_teks = ?, badge_class = ?, icon_promo = ?, \
            deskripsi_promo = ?, tipe_potongan = ?, nilai_potongan = ?, min_belanja = ?, kuota = ?, \
            tgl_mulai = ?, tgl_berakhir = ?, status_voucher = ? \
         WHERE id_voucher = ?",
    )
    .bind(&data.kode_voucher)
    .bind(&data.judul_promo)
    .bind(&data.badge_teks)
    .bind(&data.badge_class)
    .bind(&data.icon_promo)
    .bind(&data.deskripsi_promo)
    .bind(&data.tipe_potongan)
    .bind(data.nilai_potongan)
    .bind(data.min_belanja)
    .bind(data.kuota)
    .bind(data.tgl_mulai)
    .bind(data.tgl_berakhir)
    .bind(&data.status_voucher)
    .bind(id)
    .execute(&session.pool)
    .await;

    match result {
        Ok(_) => Ok(Json(json!({
            "message": format!(
                "Data & tenggat waktu voucher '{}' berhasil diperbarui!",
                data.kode_voucher
            ),
            "id_voucher": id,
        }))),
        Err(err) if mysql_errno(&err) == Some(1062) => Err(AppError::Conflict(
            format!("Kode voucher '{}' sudah digunakan oleh voucher lain.", data.kode_voucher),
        )),
        Err(err) => Err(err.into()),
    }
}

/// DELETE /api/voucher/:id — lepaskan referensi di `pesanan` lalu hapus voucher (admin).
pub async fn delete(
    Extension(session): Extension<Session>,
    ApiPath(id): ApiPath<i64>,
) -> Result<Json<Value>, AppError> {
    session.require("manage_voucher")?;

    let mut tx = session.pool.begin().await?;
    let exists: Option<i64> =
        sqlx::query_scalar("SELECT id_voucher FROM voucher_promo WHERE id_voucher = ?")
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?;
    if exists.is_none() {
        let _ = tx.rollback().await;
        return Err(AppError::NotFound(format!(
            "Voucher #{id} tidak ditemukan."
        )));
    }

    sqlx::query("UPDATE pesanan SET id_voucher = NULL WHERE id_voucher = ?")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM voucher_promo WHERE id_voucher = ?")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    Ok(Json(json!({
        "message": format!("Voucher #{id} berhasil dihapus dari database!"),
    })))
}
