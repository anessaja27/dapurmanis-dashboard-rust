use std::collections::HashSet;
use std::path::Path as FsPath;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::body::Bytes;
use axum::extract::rejection::JsonRejection;
use axum::extract::{Multipart, State};
use axum::{Extension, Json};
use rust_decimal::Decimal;
use serde_json::{json, Value};
use uuid::Uuid;

use crate::auth::Session;
use crate::error::{mysql_errno, ApiPath, AppError};
use crate::models::{KategoriItem, PorsiInput, ProdukAdmin, ProdukUpdate};
use crate::state::AppState;

const MAX_UPLOAD_BYTES: usize = 5 * 1024 * 1024;

/// GET /api/produk
pub async fn list_produk(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<ProdukAdmin>>, AppError> {
    session.require("view_all")?;
    let rows: Vec<ProdukAdmin> = sqlx::query_as(
        "SELECT p.id_produk, p.id_kategori, p.nama_produk, p.deskripsi, p.gambar, p.status_aktif, k.nama_kategori \
         FROM produk p JOIN kategori k ON p.id_kategori = k.id_kategori \
         ORDER BY p.id_produk DESC",
    )
    .fetch_all(&session.pool)
    .await?;
    Ok(Json(rows))
}

/// GET /api/kategori
pub async fn list_kategori(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<KategoriItem>>, AppError> {
    session.require("view_all")?;
    let rows: Vec<KategoriItem> = sqlx::query_as(
        "SELECT id_kategori, kode_kategori, nama_kategori, deskripsi_kategori FROM kategori ORDER BY id_kategori ASC",
    )
    .fetch_all(&session.pool)
    .await?;
    Ok(Json(rows))
}

fn default_meta(kode: &str) -> (&'static str, &'static str) {
    match kode {
        "slice" => ("Porsi personal / satuan", "🍰"),
        "half" => ("Porsi sedang / 2-3 orang", "📦"),
        "whole" => ("Paket utuh spesial", "🎂"),
        _ => ("Porsi", "🍰"),
    }
}

fn slugify(input: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;
    for ch in input.to_lowercase().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
            prev_dash = false;
        } else if !prev_dash {
            out.push('-');
            prev_dash = true;
        }
    }
    let trimmed: String = out.trim_matches('-').chars().take(60).collect();
    if trimmed.is_empty() {
        "produk".to_string()
    } else {
        trimmed
    }
}

/// Deteksi jenis gambar dari magic bytes (bukan hanya ekstensi/nama file).
fn detect_image_ext(data: &[u8]) -> Option<&'static str> {
    if data.len() >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF {
        Some("jpg")
    } else if data.len() >= 8 && &data[0..8] == b"\x89PNG\r\n\x1a\n" {
        Some("png")
    } else if data.len() >= 6 && (&data[0..6] == b"GIF87a" || &data[0..6] == b"GIF89a") {
        Some("gif")
    } else if data.len() >= 12 && &data[0..4] == b"RIFF" && &data[8..12] == b"WEBP" {
        Some("webp")
    } else {
        None
    }
}

struct PorsiValid {
    kode_porsi: String,
    nama_porsi: String,
    keterangan_porsi: String,
    icon_porsi: String,
    harga_modal: Decimal,
    harga_jual: Decimal,
    stok: i32,
}

fn validate_porsi(input: Vec<PorsiInput>) -> Result<Vec<PorsiValid>, AppError> {
    if input.is_empty() {
        return Err(AppError::BadRequest(
            "Pilih minimal 1 varian porsi (Slice, Half, atau Whole) untuk produk baru!".to_string(),
        ));
    }
    if input.len() > 3 {
        return Err(AppError::BadRequest(
            "Maksimal 3 varian porsi (Slice, Half, Whole).".to_string(),
        ));
    }

    let mut seen: HashSet<String> = HashSet::new();
    let mut result = Vec::with_capacity(input.len());

    for item in input {
        let kode = item.kode_porsi.trim().to_ascii_lowercase();
        if !matches!(kode.as_str(), "slice" | "half" | "whole") {
            return Err(AppError::BadRequest(format!(
                "Kode porsi tidak dikenal: '{}'. Gunakan slice, half, atau whole.",
                item.kode_porsi
            )));
        }
        if !seen.insert(kode.clone()) {
            return Err(AppError::BadRequest(format!(
                "Porsi '{}' dipilih lebih dari sekali.",
                kode
            )));
        }

        let nama_porsi = item.nama_porsi.trim().to_string();
        if nama_porsi.is_empty() {
            return Err(AppError::BadRequest(format!(
                "Nama porsi untuk '{}' wajib diisi.",
                kode
            )));
        }
        if nama_porsi.chars().count() > 100 {
            return Err(AppError::BadRequest(
                "Nama porsi maksimal 100 karakter.".to_string(),
            ));
        }

        let (def_ket, def_icon) = default_meta(&kode);
        let keterangan = item
            .keterangan_porsi
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| def_ket.to_string());
        if keterangan.chars().count() > 150 {
            return Err(AppError::BadRequest(
                "Keterangan porsi maksimal 150 karakter.".to_string(),
            ));
        }
        let icon = item
            .icon_porsi
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty() && s.chars().count() <= 10)
            .unwrap_or_else(|| def_icon.to_string());

        if item.harga_modal < Decimal::ZERO {
            return Err(AppError::BadRequest(format!(
                "Harga modal porsi '{}' tidak boleh negatif.",
                kode
            )));
        }
        if item.harga_jual <= Decimal::ZERO {
            return Err(AppError::BadRequest(format!(
                "Harga jual porsi '{}' harus lebih dari 0.",
                kode
            )));
        }
        if item.stok < 0 || item.stok > i32::MAX as i64 {
            return Err(AppError::BadRequest(format!(
                "Stok porsi '{}' harus bilangan bulat 0 atau lebih.",
                kode
            )));
        }

        result.push(PorsiValid {
            kode_porsi: kode,
            nama_porsi,
            keterangan_porsi: keterangan,
            icon_porsi: icon,
            harga_modal: item.harga_modal,
            harga_jual: item.harga_jual,
            stok: item.stok as i32,
        });
    }

    Ok(result)
}

/// POST /api/produk (multipart: id_kategori, nama_produk, deskripsi, porsi [JSON], gambar_file)
pub async fn create_produk(
    State(state): State<AppState>,
    Extension(session): Extension<Session>,
    mut multipart: Multipart,
) -> Result<(axum::http::StatusCode, Json<Value>), AppError> {
    session.require("manage_produk")?;

    let mut id_kategori_raw: Option<String> = None;
    let mut nama_produk_raw: Option<String> = None;
    let mut deskripsi_raw: Option<String> = None;
    let mut porsi_raw: Option<String> = None;
    let mut file_name: Option<String> = None;
    let mut file_content_type: Option<String> = None;
    let mut file_bytes: Option<Bytes> = None;

    while let Some(field) = multipart.next_field().await? {
        let name = field.name().unwrap_or("").to_string();
        match name.as_str() {
            "id_kategori" => {
                id_kategori_raw = Some(field.text().await?);
            }
            "nama_produk" => {
                nama_produk_raw = Some(field.text().await?);
            }
            "deskripsi" => {
                deskripsi_raw = Some(field.text().await?);
            }
            "porsi" => {
                porsi_raw = Some(field.text().await?);
            }
            "gambar_file" => {
                file_name = field.file_name().map(|s| s.to_string());
                file_content_type = field.content_type().map(|s| s.to_string());
                file_bytes = Some(field.bytes().await?);
            }
            _ => {
                // Field tak dikenal: tetap dibaca agar multipart tidak macet.
                let _ = field.bytes().await?;
            }
        }
    }

    // --- Validasi field teks ---
    let id_kategori: i64 = id_kategori_raw
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::BadRequest("Kategori produk wajib dipilih.".to_string()))?
        .parse::<i64>()
        .map_err(|_| AppError::BadRequest("Kategori produk tidak valid.".to_string()))?;

    let nama_produk = nama_produk_raw
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::BadRequest("Nama produk wajib diisi.".to_string()))?
        .to_string();
    if nama_produk.chars().count() > 100 {
        return Err(AppError::BadRequest(
            "Nama produk maksimal 100 karakter.".to_string(),
        ));
    }

    let deskripsi = deskripsi_raw.unwrap_or_default().trim().to_string();
    if deskripsi.chars().count() > 5000 {
        return Err(AppError::BadRequest(
            "Deskripsi produk terlalu panjang (maksimal 5000 karakter).".to_string(),
        ));
    }

    // --- Validasi varian porsi ---
    let porsi_raw = porsi_raw
        .ok_or_else(|| AppError::BadRequest("Data varian porsi wajib dikirim.".to_string()))?;
    let porsi_input: Vec<PorsiInput> = serde_json::from_str(&porsi_raw).map_err(|_| {
        AppError::BadRequest("Data varian porsi tidak valid (format JSON salah).".to_string())
    })?;
    let porsi = validate_porsi(porsi_input)?;

    // --- Validasi file gambar ---
    let bytes = match file_bytes {
        Some(b) if !b.is_empty() => b,
        _ => {
            return Err(AppError::BadRequest(
                "Silakan pilih file foto produk terlebih dahulu.".to_string(),
            ));
        }
    };
    if bytes.len() > MAX_UPLOAD_BYTES {
        return Err(AppError::PayloadTooLarge(
            "Ukuran file maksimal 5 MB.".to_string(),
        ));
    }
    let original_name = file_name.unwrap_or_default();
    let client_ext = FsPath::new(&original_name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    let _ = file_content_type;
    if !matches!(client_ext.as_str(), "jpg" | "jpeg" | "png" | "webp" | "gif") {
        return Err(AppError::BadRequest(
            "Format gambar tidak didukung! Gunakan JPG, PNG, WEBP, atau GIF.".to_string(),
        ));
    }
    let detected_ext = detect_image_ext(&bytes).ok_or_else(|| {
        AppError::BadRequest("File yang dipilih bukan gambar yang valid.".to_string())
    })?;

    // --- Validasi kategori ada di DB ---
    let kategori_exists: Option<i64> =
        sqlx::query_scalar("SELECT id_kategori FROM kategori WHERE id_kategori = ?")
            .bind(id_kategori)
            .fetch_optional(&session.pool)
            .await?;
    if kategori_exists.is_none() {
        return Err(AppError::BadRequest(
            "Kategori produk tidak ditemukan.".to_string(),
        ));
    }

    // --- Simpan file gambar ke UPLOAD_DIR ---
    let upload_dir = state.config.upload_dir.clone();
    tokio::fs::create_dir_all(&upload_dir).await.map_err(|e| {
        eprintln!("[upload] gagal membuat folder {:?}: {}", upload_dir, e);
        AppError::Internal("Gagal menyiapkan folder upload gambar.".to_string())
    })?;

    let slug = slugify(&nama_produk);
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let mut filename = format!("{slug}-{ts}.{detected_ext}");
    if upload_dir.join(&filename).exists() {
        let suffix = &Uuid::new_v4().simple().to_string()[..6];
        filename = format!("{slug}-{ts}-{suffix}.{detected_ext}");
    }
    let target_path = upload_dir.join(&filename);
    tokio::fs::write(&target_path, &bytes).await.map_err(|e| {
        eprintln!("[upload] gagal menulis {:?}: {}", target_path, e);
        AppError::Internal("Gagal menyimpan file gambar ke folder images/.".to_string())
    })?;

    let gambar = format!("{}/{}", state.config.upload_url_prefix, filename);

    // --- Transaksi insert produk + varian ---
    let insert_result: Result<i64, sqlx::Error> = async {
        let mut tx = session.pool.begin().await?;
        let res = sqlx::query(
            "INSERT INTO produk (id_kategori, nama_produk, deskripsi, gambar, status_aktif) \
             VALUES (?, ?, ?, ?, 'Aktif')",
        )
        .bind(id_kategori)
        .bind(&nama_produk)
        .bind(&deskripsi)
        .bind(&gambar)
        .execute(&mut *tx)
        .await?;
        let id_baru = res.last_insert_id() as i64;

        for p in &porsi {
            sqlx::query(
                "INSERT INTO varian_porsi \
                 (id_produk, kode_porsi, nama_porsi, keterangan_porsi, icon_porsi, harga_modal, harga_jual, stok) \
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            )
            .bind(id_baru)
            .bind(&p.kode_porsi)
            .bind(&p.nama_porsi)
            .bind(&p.keterangan_porsi)
            .bind(&p.icon_porsi)
            .bind(p.harga_modal)
            .bind(p.harga_jual)
            .bind(p.stok)
            .execute(&mut *tx)
            .await?;
        }

        tx.commit().await?;
        Ok(id_baru)
    }
    .await;

    let id_produk = match insert_result {
        Ok(id) => id,
        Err(err) => {
            // Rollback sudah otomatis saat tx di-drop; hapus file agar tidak orphan.
            let _ = tokio::fs::remove_file(&target_path).await;
            return Err(err.into());
        }
    };

    Ok((
        axum::http::StatusCode::CREATED,
        Json(json!({
            "message": format!("Produk baru '{nama_produk}' beserta varian porsinya berhasil ditambahkan!"),
            "id_produk": id_produk,
            "gambar": gambar,
        })),
    ))
}

/// PUT /api/produk/:id (JSON: nama_produk, deskripsi, status_aktif)
pub async fn update_produk(
    Extension(session): Extension<Session>,
    ApiPath(id): ApiPath<i64>,
    body: Result<Json<ProdukUpdate>, JsonRejection>,
) -> Result<Json<Value>, AppError> {
    session.require("manage_produk")?;
    let Json(body) = body?;

    let nama_produk = body.nama_produk.trim().to_string();
    if nama_produk.is_empty() {
        return Err(AppError::BadRequest(
            "Nama produk wajib diisi.".to_string(),
        ));
    }
    if nama_produk.chars().count() > 100 {
        return Err(AppError::BadRequest(
            "Nama produk maksimal 100 karakter.".to_string(),
        ));
    }
    let deskripsi = body.deskripsi.trim().to_string();
    if deskripsi.chars().count() > 5000 {
        return Err(AppError::BadRequest(
            "Deskripsi produk terlalu panjang (maksimal 5000 karakter).".to_string(),
        ));
    }
    let status_aktif = body.status_aktif.trim().to_string();
    if !matches!(status_aktif.as_str(), "Aktif" | "Nonaktif") {
        return Err(AppError::BadRequest(
            "Status produk harus 'Aktif' atau 'Nonaktif'.".to_string(),
        ));
    }

    let exists: Option<i64> =
        sqlx::query_scalar("SELECT id_produk FROM produk WHERE id_produk = ?")
            .bind(id)
            .fetch_optional(&session.pool)
            .await?;
    if exists.is_none() {
        return Err(AppError::NotFound(format!(
            "Produk #{id} tidak ditemukan."
        )));
    }

    sqlx::query(
        "UPDATE produk SET nama_produk = ?, deskripsi = ?, status_aktif = ? WHERE id_produk = ?",
    )
    .bind(&nama_produk)
    .bind(&deskripsi)
    .bind(&status_aktif)
    .bind(id)
    .execute(&session.pool)
    .await?;

    Ok(Json(json!({
        "message": format!("Produk #{id} berhasil diperbarui!"),
    })))
}

/// DELETE /api/produk/:id
/// Transaksi hapus varian lalu produk. FK 1451 → 409 dengan saran nonaktifkan produk.
pub async fn delete_produk(
    Extension(session): Extension<Session>,
    ApiPath(id): ApiPath<i64>,
) -> Result<Json<Value>, AppError> {
    session.require("manage_produk")?;

    let mut tx = session.pool.begin().await?;

    let exists: Option<i64> =
        sqlx::query_scalar("SELECT id_produk FROM produk WHERE id_produk = ?")
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?;
    if exists.is_none() {
        let _ = tx.rollback().await;
        return Err(AppError::NotFound(format!(
            "Produk #{id} tidak ditemukan."
        )));
    }

    let fk_message = "Produk tidak dapat dihapus karena variannya sudah digunakan pada riwayat pesanan. \
                      Ubah status produk menjadi 'Nonaktif' saja agar tidak tampil di storefront.";

    if let Err(err) = sqlx::query("DELETE FROM varian_porsi WHERE id_produk = ?")
        .bind(id)
        .execute(&mut *tx)
        .await
    {
        let _ = tx.rollback().await;
        if mysql_errno(&err) == Some(1451) {
            return Err(AppError::Conflict(fk_message.to_string()));
        }
        return Err(err.into());
    }

    if let Err(err) = sqlx::query("DELETE FROM produk WHERE id_produk = ?")
        .bind(id)
        .execute(&mut *tx)
        .await
    {
        let _ = tx.rollback().await;
        if mysql_errno(&err) == Some(1451) {
            return Err(AppError::Conflict(fk_message.to_string()));
        }
        return Err(err.into());
    }

    tx.commit().await?;

    Ok(Json(json!({
        "message": format!("Produk #{id} berhasil dihapus dari database!"),
    })))
}
