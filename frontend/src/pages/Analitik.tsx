import { useMemo } from 'react';
import { Boxes, RefreshCw, Ticket, TrendingUp, Wallet } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { KpiCard } from '../components/KpiCard';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { ErrorBlock, LoadingBlock } from '../components/StateBlocks';
import { formatCompactRupiah, formatNumber, formatRupiah, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import type { MetodeBayarAnalitik, OmzetKategori } from '../lib/types';

export default function Analitik() {
  const omzetState = useFetch<OmzetKategori[]>('/analitik/omzet-kategori');
  const metodeState = useFetch<MetodeBayarAnalitik[]>('/analitik/metode-bayar');

  const omzetRows = omzetState.data ?? [];
  const metodeRows = metodeState.data ?? [];

  const totals = useMemo(() => {
    const omzet = omzetRows.reduce((sum, row) => sum + toNumber(row.total_omzet), 0);
    const item = omzetRows.reduce((sum, row) => sum + toNumber(row.total_item_terjual), 0);
    const pesananKategori = omzetRows.reduce((sum, row) => sum + toNumber(row.jumlah_pesanan), 0);
    const pendapatan = metodeRows.reduce((sum, row) => sum + toNumber(row.total_pendapatan), 0);
    const diskon = metodeRows.reduce((sum, row) => sum + toNumber(row.total_diskon), 0);
    const pesananMetode = metodeRows.reduce((sum, row) => sum + toNumber(row.jumlah_pesanan), 0);
    return { omzet, item, pesananKategori, pendapatan, diskon, pesananMetode };
  }, [omzetRows, metodeRows]);

  const reloadAll = () => {
    omzetState.reload();
    metodeState.reload();
  };

  const bothEmpty = !omzetState.data && !metodeState.data;
  const initialLoading =
    bothEmpty || (omzetState.loading && !omzetState.data) || (metodeState.loading && !metodeState.data);
  const initialError = bothEmpty ? (omzetState.error ?? metodeState.error) : null;

  const omzetColumns: DataTableColumn<OmzetKategori>[] = [
    {
      key: 'nama_kategori',
      header: 'Kategori',
      minWidth: 180,
      value: (row) => row.nama_kategori,
      render: (row) => (
        <div className="cell-main">
          <span className="chip-cat">{row.nama_kategori}</span>
          <span className="cell-sub">Kategori #{row.id_kategori}</span>
        </div>
      ),
    },
    {
      key: 'jumlah_pesanan',
      header: 'Jumlah Pesanan',
      align: 'right',
      minWidth: 135,
      value: (row) => row.jumlah_pesanan,
      render: (row) => (
        <div className="cell-main align-right">
          <strong>{formatNumber(row.jumlah_pesanan)}</strong>
          <span className="cell-sub">pesanan</span>
        </div>
      ),
    },
    {
      key: 'total_item_terjual',
      header: 'Item Terjual',
      align: 'right',
      minWidth: 120,
      value: (row) => row.total_item_terjual,
      render: (row) => (
        <div className="cell-main align-right">
          <strong>{formatNumber(row.total_item_terjual)}</strong>
          <span className="cell-sub">pcs</span>
        </div>
      ),
    },
    {
      key: 'total_omzet',
      header: 'Total Omzet',
      align: 'right',
      minWidth: 170,
      value: (row) => row.total_omzet,
      render: (row) => (
        <div className="cell-main align-right">
          <span className="money">{formatRupiah(row.total_omzet)}</span>
          <span className="cell-sub">{formatCompactRupiah(row.total_omzet)}</span>
        </div>
      ),
    },
    {
      key: 'kontribusi',
      header: 'Kontribusi Omzet',
      minWidth: 190,
      value: (row) => row.total_omzet,
      render: (row) => {
        const share = totals.omzet > 0 ? (toNumber(row.total_omzet) / totals.omzet) * 100 : 0;
        return (
          <div className="share-cell">
            <div className="share-cell-head">
              <strong>{share.toFixed(1)}%</strong>
              <span className="muted">dari total</span>
            </div>
            <div className="share-track" aria-hidden="true">
              <div className="share-fill fill-burgundy" style={{ width: `${Math.max(share, share > 0 ? 2 : 0)}%` }} />
            </div>
          </div>
        );
      },
    },
  ];

  const metodeColumns: DataTableColumn<MetodeBayarAnalitik>[] = [
    {
      key: 'metode_bayar',
      header: 'Metode Bayar',
      minWidth: 190,
      value: (row) => row.metode_bayar,
      render: (row) => <strong>{row.metode_bayar}</strong>,
    },
    {
      key: 'jumlah_pesanan',
      header: 'Jumlah Pesanan',
      align: 'right',
      minWidth: 130,
      value: (row) => row.jumlah_pesanan,
      render: (row) => (
        <div className="cell-main align-right">
          <strong>{formatNumber(row.jumlah_pesanan)}</strong>
          <span className="cell-sub">
            {totals.pesananMetode > 0
              ? `${((row.jumlah_pesanan / totals.pesananMetode) * 100).toFixed(1)}% pesanan`
              : 'pesanan'}
          </span>
        </div>
      ),
    },
    {
      key: 'total_diskon',
      header: 'Total Diskon',
      align: 'right',
      minWidth: 140,
      value: (row) => row.total_diskon,
      render: (row) => (
        <span className={toNumber(row.total_diskon) > 0 ? 'money discount-text' : 'muted'}>
          {toNumber(row.total_diskon) > 0 ? `−${formatRupiah(row.total_diskon)}` : '—'}
        </span>
      ),
    },
    {
      key: 'total_pendapatan',
      header: 'Total Pendapatan',
      align: 'right',
      minWidth: 170,
      value: (row) => row.total_pendapatan,
      render: (row) => (
        <div className="cell-main align-right">
          <span className="money">{formatRupiah(row.total_pendapatan)}</span>
          <span className="cell-sub">{formatCompactRupiah(row.total_pendapatan)}</span>
        </div>
      ),
    },
    {
      key: 'rata_rata',
      header: 'Rata-rata / Pesanan',
      align: 'right',
      minWidth: 155,
      value: (row) =>
        row.jumlah_pesanan > 0 ? toNumber(row.total_pendapatan) / row.jumlah_pesanan : 0,
      render: (row) => (
        <span className="money">
          {formatRupiah(row.jumlah_pesanan > 0 ? toNumber(row.total_pendapatan) / row.jumlah_pesanan : 0)}
        </span>
      ),
    },
  ];

  return (
    <div className="page">
      <PageHeader
        actions={
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={reloadAll}
            disabled={omzetState.loading || metodeState.loading}
          >
            <RefreshCw
              size={15}
              className={omzetState.loading || metodeState.loading ? 'spin' : undefined}
              aria-hidden="true"
            />
            Muat Ulang
          </button>
        }
      />

      {initialLoading && bothEmpty ? (
        <LoadingBlock label="Memuat laporan analitik..." />
      ) : initialError && bothEmpty ? (
        <ErrorBlock message={initialError} onRetry={reloadAll} />
      ) : (
        <>
          <section className="kpi-grid kpi-grid-4" aria-label="Ringkasan analitik">
            <KpiCard
              label="Total Omzet Kategori"
              value={formatRupiah(totals.omzet)}
              hint={`${formatNumber(totals.pesananKategori)} pesanan pada view agregat`}
              icon={Wallet}
              tone="burgundy"
            />
            <KpiCard
              label="Total Item Terjual"
              value={`${formatNumber(totals.item)} pcs`}
              hint="Akumulasi qty seluruh kategori"
              icon={Boxes}
              tone="amber"
            />
            <KpiCard
              label="Total Diskon Voucher"
              value={formatRupiah(totals.diskon)}
              hint="Dari pesanan aktif (tidak dibatalkan)"
              icon={Ticket}
              tone="plum"
            />
            <KpiCard
              label="Total Pendapatan"
              value={formatRupiah(totals.pendapatan)}
              hint={`${formatNumber(totals.pesananMetode)} pesanan via rekap metode bayar`}
              icon={TrendingUp}
              tone="olive"
            />
          </section>

          <section className="card card-table">
            <div className="card-head card-head-pad">
              <div>
                <h2>Laporan Omzet per Kategori</h2>
                <p>Ringkasan performa penjualan tiap kategori dari view agregat database.</p>
              </div>
              <span className="chip-soft">Total {formatRupiah(totals.omzet)}</span>
            </div>
            {omzetState.loading && !omzetState.data ? (
              <LoadingBlock label="Memuat omzet kategori..." />
            ) : omzetState.error && !omzetState.data ? (
              <ErrorBlock message={omzetState.error} onRetry={omzetState.reload} />
            ) : (
              <>
                <DataTable<OmzetKategori>
                  columns={omzetColumns}
                  rows={omzetRows}
                  rowKey={(row) => row.id_kategori}
                  searchPlaceholder="Cari nama kategori..."
                  emptyMessage="Belum ada data omzet kategori."
                  initialPageSize={5}
                />
                <p className="source-note">
                  Sumber data: view <code>v_omzet_kategori</code> (JOIN kategori, produk, varian_porsi,
                  detail_pesanan, dan pesanan tidak dibatalkan).
                </p>
              </>
            )}
          </section>

          <section className="card card-table">
            <div className="card-head card-head-pad">
              <div>
                <h2>Rekap Metode Pembayaran</h2>
                <p>Perbandingan jumlah pesanan, diskon, dan pendapatan tiap metode pembayaran.</p>
              </div>
              <span className="chip-soft">{formatNumber(totals.pesananMetode)} pesanan aktif</span>
            </div>
            {metodeState.loading && !metodeState.data ? (
              <LoadingBlock label="Memuat rekap metode bayar..." />
            ) : metodeState.error && !metodeState.data ? (
              <ErrorBlock message={metodeState.error} onRetry={metodeState.reload} />
            ) : (
              <>
                <DataTable<MetodeBayarAnalitik>
                  columns={metodeColumns}
                  rows={metodeRows}
                  rowKey={(row) => row.metode_bayar}
                  searchPlaceholder="Cari metode pembayaran..."
                  emptyMessage="Belum ada data metode pembayaran."
                  initialPageSize={10}
                />
                <p className="source-note">
                  Sumber data: agregasi tabel <code>pesanan</code> dengan filter{' '}
                  <code>status_pesanan &lt;&gt; &apos;Dibatalkan&apos;</code>.
                </p>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
