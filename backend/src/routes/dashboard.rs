use axum::extract::State;
use axum::{Extension, Json};

use crate::auth::Session;
use crate::error::AppError;
use crate::models::*;
use crate::state::AppState;

/// GET /api/dashboard/summary
/// KPI pesanan, KPI stok, KPI pelanggan, omzet kategori, metode bayar,
/// status pesanan, dan stok menipis dalam satu response JSON.
pub async fn summary(
    State(_state): State<AppState>,
    Extension(session): Extension<Session>,
) -> Result<Json<DashboardSummary>, AppError> {
    session.require("view_all")?;
    let pool = &session.pool;

    let kpi_pesanan: KpiPesanan = sqlx::query_as(
        "SELECT CAST(COUNT(*) AS SIGNED) AS total_pesanan, \
                COALESCE(SUM(CASE WHEN status_pesanan != 'Dibatalkan' THEN total_bayar ELSE 0 END), 0) AS total_pendapatan, \
                CAST(COALESCE(SUM(CASE WHEN status_pesanan IN ('Menunggu Konfirmasi', 'Diproses Dapur', 'Siap Dikirim/Diambil') THEN 1 ELSE 0 END), 0) AS SIGNED) AS antrean_aktif \
         FROM pesanan",
    )
    .fetch_one(pool)
    .await?;

    let kpi_stok: KpiStok = sqlx::query_as(
        "SELECT CAST(COUNT(*) AS SIGNED) AS total_sku, CAST(COALESCE(SUM(stok), 0) AS SIGNED) AS total_stok FROM varian_porsi",
    )
    .fetch_one(pool)
    .await?;

    let kpi_pelanggan: KpiPelanggan =
        sqlx::query_as("SELECT CAST(COUNT(*) AS SIGNED) AS total_pelanggan FROM pelanggan")
            .fetch_one(pool)
            .await?;

    let omzet_kategori: Vec<OmzetKategori> = sqlx::query_as(
        "SELECT id_kategori, nama_kategori, jumlah_pesanan, total_item_terjual, total_omzet \
         FROM v_omzet_kategori ORDER BY total_omzet DESC",
    )
    .fetch_all(pool)
    .await?;

    let metode_bayar: Vec<MetodeBayarSummary> = sqlx::query_as(
        "SELECT metode_bayar, CAST(COUNT(*) AS SIGNED) AS jumlah_pesanan, ROUND(SUM(total_bayar), 0) AS total_pendapatan \
         FROM pesanan WHERE status_pesanan != 'Dibatalkan' \
         GROUP BY metode_bayar ORDER BY total_pendapatan DESC",
    )
    .fetch_all(pool)
    .await?;

    let status_pesanan: Vec<StatusSummary> = sqlx::query_as(
        "SELECT status_pesanan, CAST(COUNT(*) AS SIGNED) AS jumlah FROM pesanan \
         GROUP BY status_pesanan ORDER BY jumlah DESC",
    )
    .fetch_all(pool)
    .await?;

    let stok_menipis: Vec<StokMenipis> = sqlx::query_as(
        "SELECT id_varian, nama_produk, kode_porsi, stok FROM v_katalog_lengkap \
         WHERE stok <= 15 ORDER BY stok ASC, id_varian ASC LIMIT 6",
    )
    .fetch_all(pool)
    .await?;

    Ok(Json(DashboardSummary {
        kpi: DashboardKpi {
            total_pesanan: kpi_pesanan.total_pesanan,
            total_pendapatan: kpi_pesanan.total_pendapatan,
            antrean_aktif: kpi_pesanan.antrean_aktif,
            total_sku: kpi_stok.total_sku,
            total_stok: kpi_stok.total_stok,
            total_pelanggan: kpi_pelanggan.total_pelanggan,
        },
        omzet_kategori,
        metode_bayar,
        status_pesanan,
        stok_menipis,
    }))
}
