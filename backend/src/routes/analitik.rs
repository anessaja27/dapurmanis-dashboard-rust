use axum::{Extension, Json};

use crate::auth::Session;
use crate::error::AppError;
use crate::models::{MetodeBayarAnalitik, OmzetKategori};

/// GET /api/analitik/omzet-kategori
pub async fn omzet_kategori(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<OmzetKategori>>, AppError> {
    session.require("view_all")?;
    let rows: Vec<OmzetKategori> = sqlx::query_as(
        "SELECT id_kategori, nama_kategori, jumlah_pesanan, total_item_terjual, total_omzet \
         FROM v_omzet_kategori ORDER BY total_omzet DESC",
    )
    .fetch_all(&session.pool)
    .await?;
    Ok(Json(rows))
}

/// GET /api/analitik/metode-bayar
pub async fn metode_bayar(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<MetodeBayarAnalitik>>, AppError> {
    session.require("view_all")?;
    let rows: Vec<MetodeBayarAnalitik> = sqlx::query_as(
        "SELECT metode_bayar, CAST(COUNT(*) AS SIGNED) AS jumlah_pesanan, \
                ROUND(SUM(diskon_voucher), 0) AS total_diskon, \
                ROUND(SUM(total_bayar), 0) AS total_pendapatan \
         FROM pesanan WHERE status_pesanan != 'Dibatalkan' \
         GROUP BY metode_bayar ORDER BY total_pendapatan DESC",
    )
    .fetch_all(&session.pool)
    .await?;
    Ok(Json(rows))
}
