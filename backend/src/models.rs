use chrono::{NaiveDate, NaiveDateTime};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct UserInfo {
    pub username: String,
    pub role_name: String,
    pub capabilities: Vec<String>,
}

// ---------------------------------------------------------------------------
// Dashboard / Ringkasan
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, FromRow)]
pub struct KpiPesanan {
    pub total_pesanan: i64,
    pub total_pendapatan: Decimal,
    pub antrean_aktif: i64,
}

#[derive(Debug, Serialize, FromRow)]
pub struct KpiStok {
    pub total_sku: i64,
    pub total_stok: i64,
}

#[derive(Debug, Serialize, FromRow)]
pub struct KpiPelanggan {
    pub total_pelanggan: i64,
}

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct OmzetKategori {
    pub id_kategori: i64,
    pub nama_kategori: String,
    pub jumlah_pesanan: i64,
    pub total_item_terjual: Decimal,
    pub total_omzet: Decimal,
}

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct MetodeBayarSummary {
    pub metode_bayar: String,
    pub jumlah_pesanan: i64,
    pub total_pendapatan: Decimal,
}

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct StatusSummary {
    pub status_pesanan: String,
    pub jumlah: i64,
}

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct StokMenipis {
    pub id_varian: i64,
    pub nama_produk: String,
    pub kode_porsi: String,
    pub stok: i32,
}

#[derive(Debug, Serialize)]
pub struct DashboardSummary {
    pub kpi: DashboardKpi,
    pub omzet_kategori: Vec<OmzetKategori>,
    pub metode_bayar: Vec<MetodeBayarSummary>,
    pub status_pesanan: Vec<StatusSummary>,
    pub stok_menipis: Vec<StokMenipis>,
}

#[derive(Debug, Serialize)]
pub struct DashboardKpi {
    pub total_pesanan: i64,
    pub total_pendapatan: Decimal,
    pub antrean_aktif: i64,
    pub total_sku: i64,
    pub total_stok: i64,
    pub total_pelanggan: i64,
}

// ---------------------------------------------------------------------------
// Katalog & Varian
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct KatalogItem {
    pub id_varian: i64,
    pub id_produk: i64,
    pub nama_kategori: Option<String>,
    pub nama_produk: Option<String>,
    pub kode_porsi: Option<String>,
    pub nama_porsi: String,
    pub harga_modal: Option<Decimal>,
    pub harga_jual: Option<Decimal>,
    pub margin_keuntungan: Option<Decimal>,
    pub stok: i32,
}

#[derive(Debug, Deserialize)]
pub struct VarianUpdate {
    #[serde(default)]
    pub harga_modal: Option<Decimal>,
    #[serde(default)]
    pub harga_jual: Option<Decimal>,
    #[serde(default)]
    pub stok: Option<i64>,
}

// ---------------------------------------------------------------------------
// Produk & Kategori
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, FromRow)]
pub struct ProdukAdmin {
    pub id_produk: i64,
    pub id_kategori: i64,
    pub nama_produk: String,
    pub deskripsi: String,
    pub gambar: String,
    pub status_aktif: String,
    pub nama_kategori: String,
}

#[derive(Debug, Serialize, FromRow)]
pub struct KategoriItem {
    pub id_kategori: i64,
    pub kode_kategori: String,
    pub nama_kategori: String,
    pub deskripsi_kategori: String,
}

#[derive(Debug, Deserialize, Clone)]
pub struct PorsiInput {
    pub kode_porsi: String,
    pub nama_porsi: String,
    #[serde(default)]
    pub keterangan_porsi: Option<String>,
    #[serde(default)]
    pub icon_porsi: Option<String>,
    pub harga_modal: Decimal,
    pub harga_jual: Decimal,
    pub stok: i64,
}

#[derive(Debug, Deserialize)]
pub struct ProdukUpdate {
    pub nama_produk: String,
    pub deskripsi: String,
    pub status_aktif: String,
}

// ---------------------------------------------------------------------------
// Pesanan & Antrean
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct AntreanItem {
    pub id_pesanan: i64,
    pub no_order: String,
    pub tanggal_kirim: NaiveDate,
    pub waktu_kirim: String,
    pub opsi_pengiriman: String,
    pub catatan_pesanan: String,
    pub status_pesanan: String,
}

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct PesananRow {
    pub id_pesanan: i64,
    pub no_order: String,
    pub id_pelanggan: Option<i64>,
    pub id_voucher: Option<i64>,
    pub tanggal_pesanan: NaiveDateTime,
    pub tanggal_kirim: NaiveDate,
    pub waktu_kirim: String,
    pub opsi_pengiriman: String,
    pub alamat_tujuan: String,
    pub latitude_tujuan: Option<Decimal>,
    pub longitude_tujuan: Option<Decimal>,
    pub jarak_km: Option<Decimal>,
    pub catatan_pesanan: String,
    pub metode_bayar: String,
    pub status_pembayaran: String,
    pub midtrans_payment_type: Option<String>,
    pub midtrans_transaction_id: Option<String>,
    pub midtrans_transaction_status: Option<String>,
    pub midtrans_fraud_status: Option<String>,
    pub midtrans_paid_at: Option<NaiveDateTime>,
    pub midtrans_updated_at: Option<NaiveDateTime>,
    pub subtotal_produk: Decimal,
    pub diskon_voucher: Decimal,
    pub ongkos_kirim: Decimal,
    pub total_bayar: Decimal,
    pub status_pesanan: String,
    pub nama_pembeli: String,
}

#[derive(Debug, Deserialize)]
pub struct StatusUpdate {
    pub status_pesanan: String,
}

// ---------------------------------------------------------------------------
// Voucher
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct Voucher {
    pub id_voucher: i64,
    pub kode_voucher: String,
    pub judul_promo: String,
    pub badge_teks: String,
    pub badge_class: String,
    pub icon_promo: String,
    pub deskripsi_promo: String,
    pub tipe_potongan: String,
    pub nilai_potongan: Decimal,
    pub min_belanja: Decimal,
    pub kuota: i32,
    pub tgl_mulai: NaiveDate,
    pub tgl_berakhir: NaiveDate,
    pub status_voucher: String,
    pub status_otomatis: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateVoucher {
    pub kode_voucher: String,
    pub judul_promo: String,
    pub badge_teks: String,
    #[serde(default)]
    pub badge_class: Option<String>,
    #[serde(default)]
    pub icon_promo: Option<String>,
    #[serde(default)]
    pub deskripsi_promo: Option<String>,
    pub tipe_potongan: String,
    pub nilai_potongan: Decimal,
    #[serde(default)]
    pub min_belanja: Option<Decimal>,
    #[serde(default)]
    pub kuota: Option<i32>,
    pub tgl_mulai: NaiveDate,
    pub tgl_berakhir: NaiveDate,
    #[serde(default)]
    pub status_voucher: Option<String>,
}

#[derive(Debug, Deserialize, Default)]
pub struct UpdateVoucher {
    #[serde(default)]
    pub kode_voucher: Option<String>,
    #[serde(default)]
    pub judul_promo: Option<String>,
    #[serde(default)]
    pub badge_teks: Option<String>,
    #[serde(default)]
    pub badge_class: Option<String>,
    #[serde(default)]
    pub icon_promo: Option<String>,
    #[serde(default)]
    pub deskripsi_promo: Option<String>,
    #[serde(default)]
    pub tipe_potongan: Option<String>,
    #[serde(default)]
    pub nilai_potongan: Option<Decimal>,
    #[serde(default)]
    pub min_belanja: Option<Decimal>,
    #[serde(default)]
    pub kuota: Option<i32>,
    #[serde(default)]
    pub tgl_mulai: Option<NaiveDate>,
    #[serde(default)]
    pub tgl_berakhir: Option<NaiveDate>,
    #[serde(default)]
    pub status_voucher: Option<String>,
}

/// Voucher yang sudah tervalidasi dan siap disimpan.
#[derive(Debug, Clone)]
pub struct VoucherData {
    pub kode_voucher: String,
    pub judul_promo: String,
    pub badge_teks: String,
    pub badge_class: String,
    pub icon_promo: String,
    pub deskripsi_promo: String,
    pub tipe_potongan: String,
    pub nilai_potongan: Decimal,
    pub min_belanja: Decimal,
    pub kuota: i32,
    pub tgl_mulai: NaiveDate,
    pub tgl_berakhir: NaiveDate,
    pub status_voucher: String,
}

// ---------------------------------------------------------------------------
// Analitik & JOIN
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct MetodeBayarAnalitik {
    pub metode_bayar: String,
    pub jumlah_pesanan: i64,
    pub total_diskon: Decimal,
    pub total_pendapatan: Decimal,
}

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct DetailAddonRow {
    pub no_order: String,
    pub tanggal_kirim: NaiveDate,
    pub nama_pelanggan: String,
    pub nama_produk: String,
    pub nama_porsi: String,
    pub nama_addon: String,
    pub tulisan_kue: Option<String>,
    pub qty: i32,
    pub subtotal_item: Decimal,
}

#[derive(Debug, Serialize, FromRow, Clone)]
pub struct JoinVoucherRow {
    pub no_order: String,
    pub tanggal_kirim: NaiveDate,
    pub nama_pelanggan: String,
    pub no_telepon: String,
    pub kode_voucher: String,
    pub judul_promo: String,
    pub tgl_mulai: NaiveDate,
    pub tgl_berakhir: NaiveDate,
    pub diskon_voucher: Decimal,
    pub total_bayar: Decimal,
}
