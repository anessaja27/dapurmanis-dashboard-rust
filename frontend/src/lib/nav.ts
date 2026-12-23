import {
  BarChart3,
  Boxes,
  ChefHat,
  LayoutDashboard,
  Network,
  Package,
  Ticket,
  type LucideIcon,
} from 'lucide-react';
import type { Capability } from './types';

export interface NavItem {
  to: string;
  label: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  caps: Capability[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Menu Utama',
    items: [
      {
        to: '/ringkasan',
        label: 'Ringkasan & Grafik',
        title: 'Ringkasan Penjualan & Grafik',
        subtitle: 'Pantau performa omzet, distribusi pembayaran, status pesanan, dan stok toko.',
        icon: LayoutDashboard,
        caps: ['view_all'],
      },
      {
        to: '/katalog',
        label: 'Katalog & Harga',
        title: 'Manajemen Katalog & Stok',
        subtitle: 'Kelola harga modal, harga jual, dan persediaan produk secara real-time.',
        icon: Boxes,
        caps: ['view_all', 'update_stok'],
      },
      {
        to: '/produk',
        label: 'Kelola Produk',
        title: 'Manajemen Menu & Produk',
        subtitle: 'Tambah menu baru, ubah nama atau deskripsi, atur status, dan hapus produk.',
        icon: Package,
        caps: ['manage_produk'],
      },
      {
        to: '/dapur',
        label: 'Antrean Dapur & Pesanan',
        title: 'Antrean Dapur & Transaksi Pesanan',
        subtitle: 'Pantau status produksi harian dan riwayat pesanan masuk dari storefront.',
        icon: ChefHat,
        caps: ['view_all', 'view_antrean'],
      },
      {
        to: '/voucher',
        label: 'Voucher & Tenggat Waktu',
        title: 'Pengaturan Kupon & Promo',
        subtitle: 'Sesuaikan aturan diskon, kuota, dan tenggat waktu kupon spesial.',
        icon: Ticket,
        caps: ['view_all'],
      },
    ],
  },
  {
    label: 'Analitik & Query UAS',
    items: [
      {
        to: '/analitik',
        label: 'Laporan Omzet & View Agregat',
        title: 'Laporan Analitik & View Agregat',
        subtitle: 'Ringkasan performa penjualan berdasarkan kategori dan metode pembayaran.',
        icon: BarChart3,
        caps: ['view_all'],
      },
      {
        to: '/join',
        label: 'Multi-Table JOIN',
        title: 'Analisis Relasi Multi-Table JOIN',
        subtitle: 'Detail pesanan kue custom (multi add-on) dan evaluasi penggunaan voucher pelanggan.',
        icon: Network,
        caps: ['view_all'],
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function findNavItem(pathname: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));
}
