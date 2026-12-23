export type Capability =
  | 'view_all'
  | 'manage_produk'
  | 'manage_voucher'
  | 'update_varian'
  | 'update_stok'
  | 'update_status'
  | 'update_status_antrean'
  | 'view_antrean';

export interface User {
  username: string;
  role_name: string;
  capabilities: Capability[];
}

export const STATUS_PESANAN = [
  'Menunggu Konfirmasi',
  'Diproses Dapur',
  'Siap Dikirim/Diambil',
  'Selesai',
  'Dibatalkan',
] as const;

export type StatusPesanan = (typeof STATUS_PESANAN)[number];

export const VOUCHER_TIPE = ['persen', 'potongan', 'ongkir'] as const;
export type VoucherTipe = (typeof VOUCHER_TIPE)[number];

export const VOUCHER_STATUS_MANUAL = ['Aktif', 'Nonaktif'] as const;
export type VoucherStatusManual = (typeof VOUCHER_STATUS_MANUAL)[number];

export const BADGE_CLASSES = ['badge-diskon', 'badge-free', 'badge-hemat', 'badge-ongkir'] as const;
export type BadgeClass = (typeof BADGE_CLASSES)[number];

export interface DashboardSummary {
  kpi: {
    total_pesanan: number;
    total_pendapatan: number;
    antrean_aktif: number;
    total_sku: number;
    total_stok: number;
    total_pelanggan: number;
  };
  omzet_kategori: OmzetKategori[];
  metode_bayar: MetodeBayarSummary[];
  status_pesanan: StatusSummary[];
  stok_menipis: StokMenipis[];
}

export interface OmzetKategori {
  id_kategori: number;
  nama_kategori: string;
  jumlah_pesanan: number;
  total_item_terjual: number;
  total_omzet: number;
}

export interface MetodeBayarSummary {
  metode_bayar: string;
  jumlah_pesanan: number;
  total_pendapatan: number;
}

export interface StatusSummary {
  status_pesanan: string;
  jumlah: number;
}

export interface StokMenipis {
  id_varian: number;
  nama_produk: string;
  kode_porsi: string;
  stok: number;
}

export interface KatalogItem {
  id_varian: number;
  id_produk: number;
  nama_kategori: string | null;
  nama_produk: string | null;
  kode_porsi: string | null;
  nama_porsi: string;
  harga_modal: number | null;
  harga_jual: number | null;
  margin_keuntungan: number | null;
  stok: number;
}

export interface ProdukAdmin {
  id_produk: number;
  id_kategori: number;
  nama_produk: string;
  deskripsi: string;
  gambar: string;
  status_aktif: 'Aktif' | 'Nonaktif';
  nama_kategori: string;
}

export interface Kategori {
  id_kategori: number;
  kode_kategori: string;
  nama_kategori: string;
  deskripsi_kategori: string;
}

export interface PorsiInput {
  kode_porsi: string;
  nama_porsi: string;
  keterangan_porsi?: string;
  icon_porsi?: string;
  harga_modal: number;
  harga_jual: number;
  stok: number;
}

export interface AntreanItem {
  id_pesanan: number;
  no_order: string;
  tanggal_kirim: string;
  waktu_kirim: string;
  opsi_pengiriman: string;
  catatan_pesanan: string;
  status_pesanan: StatusPesanan;
}

export interface PesananRow {
  id_pesanan: number;
  no_order: string;
  id_pelanggan: number | null;
  id_voucher: number | null;
  tanggal_pesanan: string;
  tanggal_kirim: string;
  waktu_kirim: string;
  opsi_pengiriman: string;
  alamat_tujuan: string;
  latitude_tujuan: number | null;
  longitude_tujuan: number | null;
  jarak_km: number | null;
  catatan_pesanan: string;
  metode_bayar: string;
  status_pembayaran: string;
  midtrans_payment_type: string | null;
  midtrans_transaction_id: string | null;
  midtrans_transaction_status: string | null;
  midtrans_fraud_status: string | null;
  midtrans_paid_at: string | null;
  midtrans_updated_at: string | null;
  subtotal_produk: number;
  diskon_voucher: number;
  ongkos_kirim: number;
  total_bayar: number;
  status_pesanan: StatusPesanan;
  nama_pembeli: string;
}

export interface Voucher {
  id_voucher: number;
  kode_voucher: string;
  judul_promo: string;
  badge_teks: string;
  badge_class: string;
  icon_promo: string;
  deskripsi_promo: string;
  tipe_potongan: VoucherTipe;
  nilai_potongan: number;
  min_belanja: number;
  kuota: number;
  tgl_mulai: string;
  tgl_berakhir: string;
  status_voucher: VoucherStatusManual;
  status_otomatis: string;
}

export interface VoucherPayload {
  kode_voucher: string;
  judul_promo: string;
  badge_teks: string;
  badge_class: string;
  icon_promo: string;
  deskripsi_promo: string;
  tipe_potongan: VoucherTipe;
  nilai_potongan: number;
  min_belanja: number;
  kuota: number;
  tgl_mulai: string;
  tgl_berakhir: string;
  status_voucher: VoucherStatusManual;
}

export interface MetodeBayarAnalitik {
  metode_bayar: string;
  jumlah_pesanan: number;
  total_diskon: number;
  total_pendapatan: number;
}

export interface DetailAddonRow {
  no_order: string;
  tanggal_kirim: string;
  nama_pelanggan: string;
  nama_produk: string;
  nama_porsi: string;
  nama_addon: string;
  tulisan_kue: string | null;
  qty: number;
  subtotal_item: number;
}

export interface JoinVoucherRow {
  no_order: string;
  tanggal_kirim: string;
  nama_pelanggan: string;
  no_telepon: string;
  kode_voucher: string;
  judul_promo: string;
  tgl_mulai: string;
  tgl_berakhir: string;
  diskon_voucher: number;
  total_bayar: number;
}

export interface ApiMessage {
  message: string;
}
