import { useMemo, useState } from 'react';
import { CakeSlice, RefreshCw, Ticket } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../components/StateBlocks';
import { formatDate, formatNumber, formatRupiah, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import type { DetailAddonRow, JoinVoucherRow } from '../lib/types';

type TabKey = 'detail' | 'voucher';

export default function Join() {
  const [tab, setTab] = useState<TabKey>('detail');
  const detailState = useFetch<DetailAddonRow[]>('/join/detail-addon');
  const voucherState = useFetch<JoinVoucherRow[]>('/join/voucher');

  const detailRows = detailState.data ?? [];
  const voucherRows = voucherState.data ?? [];

  const detailSummary = useMemo(() => {
    return {
      qty: detailRows.reduce((sum, row) => sum + toNumber(row.qty), 0),
      subtotal: detailRows.reduce((sum, row) => sum + toNumber(row.subtotal_item), 0),
    };
  }, [detailRows]);

  const voucherSummary = useMemo(() => {
    return {
      diskon: voucherRows.reduce((sum, row) => sum + toNumber(row.diskon_voucher), 0),
      totalBayar: voucherRows.reduce((sum, row) => sum + toNumber(row.total_bayar), 0),
    };
  }, [voucherRows]);

  const detailColumns: DataTableColumn<DetailAddonRow>[] = [
    {
      key: 'no_order',
      header: 'No. Order',
      minWidth: 166,
      value: (row) => row.no_order,
      render: (row) => (
        <div className="cell-main">
          <strong className="mono">{row.no_order}</strong>
          <span className="cell-sub">Kirim {formatDate(row.tanggal_kirim)}</span>
        </div>
      ),
    },
    {
      key: 'nama_pelanggan',
      header: 'Pelanggan',
      minWidth: 140,
      value: (row) => row.nama_pelanggan,
      render: (row) => <strong>{row.nama_pelanggan}</strong>,
    },
    {
      key: 'nama_produk',
      header: 'Produk & Porsi',
      minWidth: 200,
      value: (row) => `${row.nama_produk} ${row.nama_porsi}`,
      render: (row) => (
        <div className="cell-main">
          <strong>{row.nama_produk}</strong>
          <span className="cell-sub">{row.nama_porsi}</span>
        </div>
      ),
    },
    {
      key: 'nama_addon',
      header: 'Add-on',
      minWidth: 200,
      value: (row) => row.nama_addon,
      render: (row) => (
        <div className="addon-chips">
          {(row.nama_addon || '—')
            .split(' + ')
            .filter(Boolean)
            .map((addon, index) => (
              <span className="chip-addon" key={`${addon}-${index}`}>
                {addon}
              </span>
            ))}
        </div>
      ),
    },
    {
      key: 'tulisan_kue',
      header: 'Tulisan Kue',
      minWidth: 140,
      value: (row) => row.tulisan_kue ?? '',
      render: (row) =>
        row.tulisan_kue ? (
          <span className="note-text cake-text">“{row.tulisan_kue}”</span>
        ) : (
          <span className="muted">—</span>
        ),
    },
    {
      key: 'qty',
      header: 'Qty',
      align: 'center',
      minWidth: 58,
      value: (row) => row.qty,
      render: (row) => <strong>{formatNumber(row.qty)}</strong>,
    },
    {
      key: 'subtotal_item',
      header: 'Subtotal Item',
      align: 'right',
      minWidth: 122,
      value: (row) => row.subtotal_item,
      render: (row) => <span className="money">{formatRupiah(row.subtotal_item)}</span>,
    },
  ];

  const voucherColumns: DataTableColumn<JoinVoucherRow>[] = [
    {
      key: 'no_order',
      header: 'No. Order',
      minWidth: 190,
      value: (row) => row.no_order,
      render: (row) => (
        <div className="cell-main">
          <strong className="mono">{row.no_order}</strong>
          <span className="cell-sub">Kirim {formatDate(row.tanggal_kirim)}</span>
        </div>
      ),
    },
    {
      key: 'nama_pelanggan',
      header: 'Pelanggan',
      minWidth: 180,
      value: (row) => row.nama_pelanggan,
      search: (row) => `${row.nama_pelanggan} ${row.no_telepon}`,
      render: (row) => (
        <div className="cell-main">
          <strong>{row.nama_pelanggan}</strong>
          <span className="cell-sub">{row.no_telepon || '—'}</span>
        </div>
      ),
    },
    {
      key: 'kode_voucher',
      header: 'Voucher',
      minWidth: 210,
      value: (row) => row.kode_voucher,
      filterable: true,
      filterLabel: 'Kode Voucher',
      render: (row) => (
        <div className="cell-main">
          <span>
            <span className="code-pill mono">{row.kode_voucher}</span>
          </span>
          <span className="cell-sub">{row.judul_promo}</span>
        </div>
      ),
    },
    {
      key: 'periode',
      header: 'Periode Voucher',
      minWidth: 195,
      value: (row) => `${row.tgl_mulai} ${row.tgl_berakhir}`,
      render: (row) => (
        <span className="cell-sub-strong">
          {formatDate(row.tgl_mulai)} – {formatDate(row.tgl_berakhir)}
        </span>
      ),
    },
    {
      key: 'diskon_voucher',
      header: 'Diskon',
      align: 'right',
      minWidth: 125,
      value: (row) => row.diskon_voucher,
      render: (row) => (
        <span className={toNumber(row.diskon_voucher) > 0 ? 'money discount-text' : 'muted'}>
          {toNumber(row.diskon_voucher) > 0 ? `−${formatRupiah(row.diskon_voucher)}` : '—'}
        </span>
      ),
    },
    {
      key: 'total_bayar',
      header: 'Total Bayar',
      align: 'right',
      minWidth: 140,
      value: (row) => row.total_bayar,
      render: (row) => <span className="money money-strong">{formatRupiah(row.total_bayar)}</span>,
    },
  ];

  const reloadAll = () => {
    detailState.reload();
    voucherState.reload();
  };

  const loadingActive = tab === 'detail' ? detailState.loading : voucherState.loading;

  return (
    <div className="page">
      <PageHeader
        actions={
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={reloadAll}
            disabled={detailState.loading || voucherState.loading}
          >
            <RefreshCw
              size={15}
              className={detailState.loading || voucherState.loading ? 'spin' : undefined}
              aria-hidden="true"
            />
            Muat Ulang
          </button>
        }
      />

      <div className="tabs" role="tablist" aria-label="Jenis laporan JOIN">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'detail'}
          className={`tab-btn${tab === 'detail' ? ' is-active' : ''}`}
          onClick={() => setTab('detail')}
        >
          <CakeSlice size={17} aria-hidden="true" />
          Pesanan Kue Custom (Multi Add-on)
          {detailState.data && <span className="tab-count">{detailRows.length}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'voucher'}
          className={`tab-btn${tab === 'voucher' ? ' is-active' : ''}`}
          onClick={() => setTab('voucher')}
        >
          <Ticket size={17} aria-hidden="true" />
          Evaluasi Voucher Pelanggan
          {voucherState.data && <span className="tab-count">{voucherRows.length}</span>}
        </button>
      </div>

      {tab === 'detail' && (
        <section className="card card-table" role="tabpanel">
          <div className="card-head card-head-pad">
            <div>
              <h2>Detail Pesanan Kue Custom (Multi Add-on)</h2>
              <p>
                Pesanan dengan tulisan kue custom beserta seluruh add-on yang dipilih, diurutkan
                dari jumlah add-on terbanyak.
              </p>
            </div>
            {detailState.data && (
              <span className="chip-soft">
                {formatNumber(detailRows.length)} baris · {formatNumber(detailSummary.qty)} pcs ·{' '}
                {formatRupiah(detailSummary.subtotal)}
              </span>
            )}
          </div>
          {detailState.loading && !detailState.data ? (
            <LoadingBlock label="Memuat detail pesanan custom..." />
          ) : detailState.error && !detailState.data ? (
            <ErrorBlock message={detailState.error} onRetry={detailState.reload} />
          ) : detailRows.length === 0 ? (
            <EmptyBlock message="Belum ada pesanan kue custom dengan tulisan kue." />
          ) : (
            <>
              <DataTable<DetailAddonRow>
                columns={detailColumns}
                rows={detailRows}
                rowKey={(row) => `${row.no_order}-${row.nama_produk}-${row.nama_porsi}-${row.tulisan_kue ?? ''}`}
                searchPlaceholder="Cari no. order, pelanggan, produk, add-on, atau tulisan kue..."
                emptyMessage="Tidak ada pesanan custom yang cocok dengan pencarian atau filter."
                initialPageSize={10}
              />
              <p className="source-note">
                Sumber data: JOIN <code>detail_pesanan</code>, <code>pesanan</code>,{' '}
                <code>pelanggan</code>, <code>varian_porsi</code>, <code>produk</code>,{' '}
                <code>detail_pesanan_addon</code>, dan <code>addon_kue</code> dengan{' '}
                <code>GROUP_CONCAT(DISTINCT nama_addon)</code> untuk baris yang memiliki{' '}
                <code>tulisan_kue</code>.
              </p>
            </>
          )}
        </section>
      )}

      {tab === 'voucher' && (
        <section className="card card-table" role="tabpanel">
          <div className="card-head card-head-pad">
            <div>
              <h2>Evaluasi Penggunaan Voucher Pelanggan</h2>
              <p>
                Daftar pesanan aktif yang memakai kupon promo beserta nilai diskon dan total
                pembayarannya.
              </p>
            </div>
            {voucherState.data && (
              <span className="chip-soft">
                {formatNumber(voucherRows.length)} pesanan · diskon {formatRupiah(voucherSummary.diskon)}
              </span>
            )}
          </div>
          {voucherState.loading && !voucherState.data ? (
            <LoadingBlock label="Memuat evaluasi voucher..." />
          ) : voucherState.error && !voucherState.data ? (
            <ErrorBlock message={voucherState.error} onRetry={voucherState.reload} />
          ) : voucherRows.length === 0 ? (
            <EmptyBlock message="Belum ada pesanan aktif yang menggunakan voucher." />
          ) : (
            <>
              <DataTable<JoinVoucherRow>
                columns={voucherColumns}
                rows={voucherRows}
                rowKey={(row) => `${row.no_order}-${row.kode_voucher}`}
                searchPlaceholder="Cari no. order, pelanggan, telepon, atau kode voucher..."
                emptyMessage="Tidak ada data voucher yang cocok dengan pencarian atau filter."
                initialPageSize={10}
              />
              <p className="source-note">
                Sumber data: JOIN <code>pesanan</code>, <code>pelanggan</code>, dan{' '}
                <code>voucher_promo</code> untuk pesanan dengan{' '}
                <code>status_pesanan &lt;&gt; &apos;Dibatalkan&apos;</code>. Total nilai diskon{' '}
                {formatRupiah(voucherSummary.diskon)} dari total bayar{' '}
                {formatRupiah(voucherSummary.totalBayar)}.
              </p>
            </>
          )}
        </section>
      )}

      {loadingActive && (
        <p className="sr-only" role="status">
          Memuat data...
        </p>
      )}
    </div>
  );
}
