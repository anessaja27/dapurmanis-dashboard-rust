use axum::{Extension, Json};

use crate::auth::Session;
use crate::error::AppError;
use crate::models::{DetailAddonRow, JoinVoucherRow};

/// GET /api/join/detail-addon — query `$qCustomJoin` (detail pesanan custom multi add-on).
pub async fn detail_addon(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<DetailAddonRow>>, AppError> {
    session.require("view_all")?;
    let rows: Vec<DetailAddonRow> = sqlx::query_as(
        "SELECT \
            ps.no_order, \
            ps.tanggal_kirim, \
            COALESCE(pl.nama_pelanggan, 'Walk-in Guest') AS nama_pelanggan, \
            pr.nama_produk, \
            vp.nama_porsi, \
            COALESCE(GROUP_CONCAT(DISTINCT ad.nama_addon SEPARATOR ' + '), 'Tanpa Add-on') AS nama_addon, \
            dp.tulisan_kue, \
            dp.qty, \
            ROUND(dp.subtotal_item, 0) AS subtotal_item \
         FROM detail_pesanan dp \
         INNER JOIN pesanan ps ON dp.id_pesanan = ps.id_pesanan \
         LEFT JOIN pelanggan pl ON ps.id_pelanggan = pl.id_pelanggan \
         INNER JOIN varian_porsi vp ON dp.id_varian = vp.id_varian \
         INNER JOIN produk pr ON vp.id_produk = pr.id_produk \
         LEFT JOIN detail_pesanan_addon dpa ON dp.id_detail = dpa.id_detail \
         LEFT JOIN addon_kue ad ON dpa.id_addon = ad.id_addon \
         WHERE dp.tulisan_kue IS NOT NULL \
         GROUP BY \
            dp.id_detail, ps.no_order, ps.tanggal_kirim, pl.nama_pelanggan, \
            pr.nama_produk, vp.nama_porsi, dp.tulisan_kue, dp.qty, dp.subtotal_item \
         ORDER BY COUNT(DISTINCT dpa.id_addon) DESC, ps.id_pesanan DESC",
    )
    .fetch_all(&session.pool)
    .await?;
    Ok(Json(rows))
}

/// GET /api/join/voucher — query `$qJoinVoucher` (evaluasi penggunaan voucher pelanggan).
pub async fn voucher(
    Extension(session): Extension<Session>,
) -> Result<Json<Vec<JoinVoucherRow>>, AppError> {
    session.require("view_all")?;
    let rows: Vec<JoinVoucherRow> = sqlx::query_as(
        "SELECT \
            ps.no_order, \
            ps.tanggal_kirim, \
            pl.nama_pelanggan, \
            pl.no_telepon, \
            vc.kode_voucher, \
            vc.judul_promo, \
            vc.tgl_mulai, \
            vc.tgl_berakhir, \
            ROUND(ps.diskon_voucher, 0) AS diskon_voucher, \
            ROUND(ps.total_bayar, 0) AS total_bayar \
         FROM pesanan ps \
         INNER JOIN pelanggan pl ON ps.id_pelanggan = pl.id_pelanggan \
         INNER JOIN voucher_promo vc ON ps.id_voucher = vc.id_voucher \
         WHERE ps.status_pesanan != 'Dibatalkan' \
         ORDER BY ps.id_pesanan DESC",
    )
    .fetch_all(&session.pool)
    .await?;
    Ok(Json(rows))
}
