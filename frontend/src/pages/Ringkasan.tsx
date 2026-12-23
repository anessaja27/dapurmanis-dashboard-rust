import { useMemo } from 'react';
import {
  Boxes,
  ChefHat,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { KpiCard } from '../components/KpiCard';
import { CHART_COLORS, DonutChart, HorizontalBars } from '../components/Charts';
import { PorsiPill, StatusBadge, StokPill, statusTone } from '../components/Badge';
import { ErrorBlock, LoadingBlock } from '../components/StateBlocks';
import { useFetch } from '../lib/useFetch';
import {
  formatCompactRupiah,
  formatNumber,
  formatRupiah,
  toNumber,
} from '../lib/format';
import type { DashboardSummary, StatusPesanan } from '../lib/types';
import { STATUS_PESANAN } from '../lib/types';

export default function Ringkasan() {
  const { data, loading, error, reload } = useFetch<DashboardSummary>('/dashboard/summary');

  const omzetBars = useMemo(() => {
    if (!data) return [];
    return [...data.omzet_kategori]
      .sort((a, b) => toNumber(b.total_omzet) - toNumber(a.total_omzet))
      .map((row) => ({
        label: row.nama_kategori,
        value: toNumber(row.total_omzet),
        formatted: formatCompactRupiah(row.total_omzet),
        meta: `${formatNumber(row.jumlah_pesanan)} pesanan · ${formatNumber(row.total_item_terjual)} item terjual`,
      }));
  }, [data]);

  const totalOmzet = useMemo(
    () => (data ? data.omzet_kategori.reduce((sum, row) => sum + toNumber(row.total_omzet), 0) : 0),
    [data],
  );

  const totalMetodePesanan = useMemo(
    () => (data ? data.metode_bayar.reduce((sum, row) => sum + row.jumlah_pesanan, 0) : 0),
    [data],
  );

  const totalMetodePendapatan = useMemo(
    () => (data ? data.metode_bayar.reduce((sum, row) => sum + toNumber(row.total_pendapatan), 0) : 0),
    [data],
  );

  const statusRows = useMemo(() => {
    if (!data) return [];
    const order: Record<string, number> = {};
    STATUS_PESANAN.forEach((status, index) => {
      order[status] = index;
    });
    return [...data.status_pesanan].sort(
      (a, b) => (order[a.status_pesanan] ?? 99) - (order[b.status_pesanan] ?? 99),
    );
  }, [data]);

  const statusTotal = useMemo(
    () => statusRows.reduce((sum, row) => sum + row.jumlah, 0),
    [statusRows],
  );

  const reloadButton = (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={reload}
      disabled={loading}
    >
      <RefreshCw size={15} className={loading ? 'spin' : undefined} aria-hidden="true" />
      Muat Ulang
    </button>
  );

  return (
    <div className="page">
      <PageHeader actions={reloadButton} />

      {loading && !data ? (
        <LoadingBlock label="Memuat ringkasan penjualan..." />
      ) : error && !data ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : data ? (
        <>
          {error && (
            <div className="form-alert form-alert-soft" role="alert">
              Gagal memperbarui data terbaru: {error}
            </div>
          )}

          <section className="kpi-grid" aria-label="Indikator utama toko">
            <KpiCard
              label="Total Pesanan"
              value={formatNumber(data.kpi.total_pesanan)}
              hint="Seluruh transaksi yang tercatat"
              icon={ShoppingBag}
              tone="burgundy"
            />
            <KpiCard
              label="Total Pendapatan"
              value={formatRupiah(data.kpi.total_pendapatan)}
              hint="Di luar pesanan yang dibatalkan"
              icon={Wallet}
              tone="olive"
            />
            <KpiCard
              label="Antrean Aktif"
              value={formatNumber(data.kpi.antrean_aktif)}
              hint="Menunggu, diproses, siap diambil"
              icon={ChefHat}
              tone="amber"
            />
            <KpiCard
              label="Total SKU"
              value={`${formatNumber(data.kpi.total_sku)} SKU`}
              hint={`${formatNumber(data.kpi.total_stok)} pcs stok tersedia`}
              icon={Boxes}
              tone="plum"
            />
            <KpiCard
              label="Total Pelanggan"
              value={formatNumber(data.kpi.total_pelanggan)}
              hint="Pelanggan terdaftar di toko"
              icon={Users}
              tone="slate"
            />
          </section>

          <section className="bento-grid" aria-label="Grafik penjualan">
            <article className="card bento-7">
              <div className="card-head">
                <div>
                  <h2>Omzet per Kategori</h2>
                  <p>Kontribusi pendapatan tiap kategori dari view agregat.</p>
                </div>
                <span className="chip-soft">
                  <TrendingUp size={14} aria-hidden="true" />
                  Total {formatCompactRupiah(totalOmzet)}
                </span>
              </div>
              {omzetBars.length > 0 ? (
                <HorizontalBars items={omzetBars} ariaLabel="Grafik omzet per kategori" />
              ) : (
                <p className="muted">Belum ada data omzet kategori.</p>
              )}
            </article>

            <article className="card bento-5">
              <div className="card-head">
                <div>
                  <h2>Metode Pembayaran</h2>
                  <p>Distribusi pesanan aktif berdasarkan metode bayar.</p>
                </div>
                <span className="chip-soft">Total {formatCompactRupiah(totalMetodePendapatan)}</span>
              </div>
              {data.metode_bayar.length > 0 ? (
                <>
                  <DonutChart
                    items={data.metode_bayar.map((row) => ({
                      label: row.metode_bayar,
                      value: row.jumlah_pesanan,
                    }))}
                    total={totalMetodePesanan}
                    centerValue={formatNumber(totalMetodePesanan)}
                    centerLabel="pesanan"
                  />
                  <ul className="legend-list">
                    {data.metode_bayar.map((row, index) => (
                      <li key={row.metode_bayar}>
                        <span
                          className="legend-dot"
                          style={{ background: CHART_COLORS[index % CHART_COLORS.length] }}
                          aria-hidden="true"
                        />
                        <span className="legend-name" title={row.metode_bayar}>
                          {row.metode_bayar}
                        </span>
                        <span className="legend-val">
                          <strong>{formatNumber(row.jumlah_pesanan)}</strong>
                          <small>{formatCompactRupiah(row.total_pendapatan)}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="muted">Belum ada data metode pembayaran.</p>
              )}
            </article>
          </section>

          <section className="bento-grid" aria-label="Status pesanan dan stok">
            <article className="card bento-7">
              <div className="card-head">
                <div>
                  <h2>Status Pesanan</h2>
                  <p>Sebaran seluruh pesanan berdasarkan status terkini.</p>
                </div>
                <span className="chip-soft">{formatNumber(statusTotal)} pesanan</span>
              </div>
              {statusRows.length > 0 ? (
                <ul className="status-list">
                  {statusRows.map((row) => {
                    const share = statusTotal > 0 ? (row.jumlah / statusTotal) * 100 : 0;
                    return (
                      <li key={row.status_pesanan} className="status-row">
                        <div className="status-row-head">
                          <StatusBadge status={row.status_pesanan} />
                          <span className="status-count">
                            <strong>{formatNumber(row.jumlah)}</strong>
                            <small>{share.toFixed(1)}%</small>
                          </span>
                        </div>
                        <div className="share-track" aria-hidden="true">
                          <div
                            className={`share-fill fill-${statusTone(row.status_pesanan as StatusPesanan)}`}
                            style={{ width: `${Math.max(share, row.jumlah > 0 ? 2 : 0)}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="muted">Belum ada data status pesanan.</p>
              )}
            </article>

            <article className="card bento-5">
              <div className="card-head">
                <div>
                  <h2>Stok Menipis</h2>
                  <p>Varian dengan stok 15 pcs atau kurang — segera lakukan restok.</p>
                </div>
                <span className="chip-soft chip-warn">{data.stok_menipis.length} varian</span>
              </div>
              {data.stok_menipis.length > 0 ? (
                <ul className="stock-list">
                  {data.stok_menipis.map((row) => (
                    <li key={row.id_varian} className="stock-row">
                      <div className="stock-info">
                        <strong>{row.nama_produk}</strong>
                        <span className="stock-meta">
                          <PorsiPill kode={row.kode_porsi} />
                          <span className="muted">Varian #{row.id_varian}</span>
                        </span>
                      </div>
                      <StokPill stok={row.stok} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Semua stok varian dalam kondisi aman.</p>
              )}
            </article>
          </section>
        </>
      ) : null}
    </div>
  );
}
