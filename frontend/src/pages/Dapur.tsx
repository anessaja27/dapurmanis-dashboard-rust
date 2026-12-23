import { useMemo, useState } from 'react';
import { Clock, Flame, PackageCheck, RefreshCw, UtensilsCrossed } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { OpsiBadge, PaymentBadge, StatusBadge, statusTone } from '../components/Badge';
import { ErrorBlock, LoadingBlock, Spinner } from '../components/StateBlocks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, errorMessage } from '../lib/api';
import { formatDate, formatDateTime, formatNumber, formatRupiah, toNumber, truncate } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import type { AntreanItem, PesananRow, StatusPesanan } from '../lib/types';
import { STATUS_PESANAN } from '../lib/types';

function StatusSelect({
  value,
  busy,
  onChange,
  label,
}: {
  value: StatusPesanan;
  busy: boolean;
  onChange: (next: StatusPesanan) => void;
  label: string;
}) {
  return (
    <div className={`status-select-wrap${busy ? ' is-busy' : ''}`}>
      <select
        className={`status-select tone-${statusTone(value)}`}
        value={value}
        disabled={busy}
        onChange={(event) => onChange(event.target.value as StatusPesanan)}
        aria-label={label}
      >
        {STATUS_PESANAN.map((status) => (
          <option value={status} key={status}>
            {status}
          </option>
        ))}
      </select>
      {busy && <Spinner size={15} />}
    </div>
  );
}

export default function Dapur() {
  const { can } = useAuth();
  const toast = useToast();
  const canViewAll = can('view_all');
  const canUpdatePesanan = can('update_status');
  const canUpdateAntrean = can('update_status') || can('update_status_antrean');

  const antreanState = useFetch<AntreanItem[]>('/antrean');
  const pesananState = useFetch<PesananRow[]>(canViewAll ? '/pesanan' : null);

  const [busyAntrean, setBusyAntrean] = useState<number | null>(null);
  const [busyPesanan, setBusyPesanan] = useState<number | null>(null);

  const antrean = antreanState.data ?? [];
  const pesanan = pesananState.data ?? [];

  const queueStats = useMemo(() => {
    const count = (status: StatusPesanan) =>
      antrean.filter((row) => row.status_pesanan === status).length;
    return {
      menunggu: count('Menunggu Konfirmasi'),
      diproses: count('Diproses Dapur'),
      siap: count('Siap Dikirim/Diambil'),
      total: antrean.length,
    };
  }, [antrean]);

  const refreshAll = () => {
    antreanState.reload();
    if (canViewAll) pesananState.reload();
  };

  const updateAntreanStatus = async (row: AntreanItem, next: StatusPesanan) => {
    if (next === row.status_pesanan || busyAntrean !== null) return;
    setBusyAntrean(row.id_pesanan);
    try {
      const res = await api.patch<{ message: string }>(`/pesanan/${row.id_pesanan}/status`, {
        status_pesanan: next,
      });
      toast.success(res.message || `Status pesanan ${row.no_order} diperbarui.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyAntrean(null);
      antreanState.reload();
      if (canViewAll) pesananState.reload();
    }
  };

  const updatePesananStatus = async (row: PesananRow, next: StatusPesanan) => {
    if (next === row.status_pesanan || busyPesanan !== null) return;
    setBusyPesanan(row.id_pesanan);
    try {
      const res = await api.patch<{ message: string }>(`/pesanan/${row.id_pesanan}/status`, {
        status_pesanan: next,
      });
      toast.success(res.message || `Status pesanan ${row.no_order} diperbarui.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyPesanan(null);
      pesananState.reload();
      antreanState.reload();
    }
  };

  /* ---------------------------- Kolom Antrean ---------------------------- */
  const antreanColumns: DataTableColumn<AntreanItem>[] = [
    {
      key: 'no_order',
      header: 'No. Order',
      minWidth: 185,
      value: (row) => row.no_order,
      render: (row) => (
        <div className="cell-main">
          <strong className="mono">{row.no_order}</strong>
          <span className="cell-sub">Pesanan #{row.id_pesanan}</span>
        </div>
      ),
    },
    {
      key: 'tanggal_kirim',
      header: 'Jadwal Kirim',
      minWidth: 135,
      value: (row) => `${row.tanggal_kirim} ${row.waktu_kirim}`,
      render: (row) => (
        <div className="cell-main">
          <strong>{formatDate(row.tanggal_kirim)}</strong>
          <span className="cell-sub">{row.waktu_kirim || '—'}</span>
        </div>
      ),
    },
    {
      key: 'opsi_pengiriman',
      header: 'Pengiriman',
      minWidth: 120,
      value: (row) => row.opsi_pengiriman,
      search: (row) => `${row.opsi_pengiriman} ${row.opsi_pengiriman === 'pickup' ? 'Pickup' : 'Delivery'}`,
      filterable: true,
      filterOptions: ['delivery', 'pickup'],
      filterLabels: { delivery: 'Delivery', pickup: 'Pickup' },
      render: (row) => <OpsiBadge opsi={row.opsi_pengiriman} />,
    },
    {
      key: 'catatan_pesanan',
      header: 'Catatan',
      minWidth: 170,
      value: (row) => row.catatan_pesanan,
      render: (row) => (
        <span className="note-text" title={row.catatan_pesanan || undefined}>
          {truncate(row.catatan_pesanan, 46) || '—'}
        </span>
      ),
    },
    {
      key: 'status_pesanan',
      header: 'Status Pesanan',
      minWidth: canUpdateAntrean ? 220 : 190,
      value: (row) => row.status_pesanan,
      filterable: true,
      filterOptions: [...STATUS_PESANAN],
      filterLabel: 'Status',
      render: (row) =>
        canUpdateAntrean ? (
          <StatusSelect
            value={row.status_pesanan}
            busy={busyAntrean === row.id_pesanan}
            onChange={(next) => void updateAntreanStatus(row, next)}
            label={`Ubah status antrean ${row.no_order}`}
          />
        ) : (
          <StatusBadge status={row.status_pesanan} />
        ),
    },
  ];

  /* ---------------------------- Kolom Pesanan ---------------------------- */
  const pesananColumns: DataTableColumn<PesananRow>[] = [
    {
      key: 'no_order',
      header: 'Pesanan',
      minWidth: 190,
      value: (row) => row.no_order,
      search: (row) => `${row.no_order} ${row.tanggal_pesanan} ${row.nama_pembeli} ${row.catatan_pesanan}`,
      render: (row) => (
        <div className="cell-main">
          <strong className="mono">{row.no_order}</strong>
          <span className="cell-sub">{formatDateTime(row.tanggal_pesanan)}</span>
        </div>
      ),
    },
    {
      key: 'nama_pembeli',
      header: 'Pembeli',
      minWidth: 160,
      value: (row) => row.nama_pembeli,
      render: (row) => (
        <div className="cell-main">
          <strong>{row.nama_pembeli}</strong>
          <span className="cell-sub">
            {row.id_pelanggan ? `Pelanggan #${row.id_pelanggan}` : 'Tanpa akun pelanggan'}
          </span>
        </div>
      ),
    },
    {
      key: 'pengiriman',
      header: 'Pengiriman',
      minWidth: 185,
      value: (row) => row.opsi_pengiriman,
      search: (row) =>
        `${row.opsi_pengiriman} ${row.opsi_pengiriman === 'pickup' ? 'Pickup' : 'Delivery'} ${row.alamat_tujuan}`,
      filterable: true,
      filterOptions: ['delivery', 'pickup'],
      filterLabels: { delivery: 'Delivery', pickup: 'Pickup' },
      filterLabel: 'Pengiriman',
      render: (row) => (
        <div className="cell-main">
          <div>
            <OpsiBadge opsi={row.opsi_pengiriman} />
          </div>
          <span className="cell-sub">
            {formatDate(row.tanggal_kirim)} · {row.waktu_kirim || '—'}
          </span>
          {row.opsi_pengiriman === 'delivery' && row.alamat_tujuan && (
            <span className="cell-sub" title={row.alamat_tujuan}>
              {truncate(row.alamat_tujuan, 34)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'metode_bayar',
      header: 'Pembayaran',
      minWidth: 160,
      value: (row) => row.metode_bayar,
      search: (row) =>
        `${row.metode_bayar} ${row.status_pembayaran} ${row.total_bayar} ${row.diskon_voucher} ${row.ongkos_kirim}`,
      filterable: true,
      filterLabel: 'Metode Bayar',
      render: (row) => (
        <div className="cell-main">
          <strong>{row.metode_bayar}</strong>
          <span className="money pay-total">{formatRupiah(row.total_bayar)}</span>
          {toNumber(row.diskon_voucher) > 0 && (
            <span className="cell-sub">Diskon −{formatRupiah(row.diskon_voucher)}</span>
          )}
        </div>
      ),
    },
    {
      key: 'status_pembayaran',
      header: 'Status Bayar',
      minWidth: 105,
      value: (row) => row.status_pembayaran,
      filterable: true,
      filterOptions: ['lunas', 'pending', 'gagal'],
      filterLabels: { lunas: 'Lunas', pending: 'Pending', gagal: 'Gagal' },
      filterLabel: 'Status Bayar',
      render: (row) => (
        <div className="cell-main">
          <div>
            <PaymentBadge status={row.status_pembayaran} />
          </div>
          {row.midtrans_payment_type && (
            <span className="cell-sub">Midtrans · {row.midtrans_payment_type}</span>
          )}
        </div>
      ),
    },
    {
      key: 'status_pesanan',
      header: 'Status Pesanan',
      minWidth: canUpdatePesanan ? 220 : 190,
      value: (row) => row.status_pesanan,
      filterable: true,
      filterOptions: [...STATUS_PESANAN],
      filterLabel: 'Status Pesanan',
      render: (row) =>
        canUpdatePesanan ? (
          <StatusSelect
            value={row.status_pesanan}
            busy={busyPesanan === row.id_pesanan}
            onChange={(next) => void updatePesananStatus(row, next)}
            label={`Ubah status pesanan ${row.no_order}`}
          />
        ) : (
          <StatusBadge status={row.status_pesanan} />
        ),
    },
  ];

  return (
    <div className="page">
      <PageHeader
        subtitle={
          canViewAll
            ? undefined
            : 'Pantau antrean produksi harian dan perbarui status pesanan yang sedang dikerjakan.'
        }
        actions={
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={refreshAll}
            disabled={antreanState.loading || pesananState.loading}
          >
            <RefreshCw
              size={15}
              className={antreanState.loading || pesananState.loading ? 'spin' : undefined}
              aria-hidden="true"
            />
            Muat Ulang
          </button>
        }
      />

      <section className="mini-stats" aria-label="Ringkasan antrean dapur">
        <div className="mini-stat">
          <span className="mini-stat-icon tone-burgundy" aria-hidden="true">
            <UtensilsCrossed size={19} />
          </span>
          <div>
            <span>Total Antrean Aktif</span>
            <strong>{formatNumber(queueStats.total)}</strong>
          </div>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-icon tone-neutral" aria-hidden="true">
            <Clock size={19} />
          </span>
          <div>
            <span>Menunggu Konfirmasi</span>
            <strong>{formatNumber(queueStats.menunggu)}</strong>
          </div>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-icon tone-amber" aria-hidden="true">
            <Flame size={19} />
          </span>
          <div>
            <span>Diproses Dapur</span>
            <strong>{formatNumber(queueStats.diproses)}</strong>
          </div>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-icon tone-blue" aria-hidden="true">
            <PackageCheck size={19} />
          </span>
          <div>
            <span>Siap Dikirim/Diambil</span>
            <strong>{formatNumber(queueStats.siap)}</strong>
          </div>
        </div>
      </section>

      <section className="card card-table">
        <div className="card-head card-head-pad">
          <div>
            <h2>Antrean Dapur Aktif</h2>
            <p>
              Pesanan berstatus Menunggu Konfirmasi, Diproses Dapur, atau Siap Dikirim/Diambil
              {canUpdateAntrean
                ? ' — ubah status langsung dari dropdown untuk memicu log perubahan.'
                : '.'}
            </p>
          </div>
          <span className="chip-soft">{formatNumber(antrean.length)} antrean</span>
        </div>
        {antreanState.loading && !antreanState.data ? (
          <LoadingBlock label="Memuat antrean dapur..." />
        ) : antreanState.error && !antreanState.data ? (
          <ErrorBlock message={antreanState.error} onRetry={antreanState.reload} />
        ) : (
          <DataTable<AntreanItem>
            columns={antreanColumns}
            rows={antrean}
            rowKey={(row) => row.id_pesanan}
            searchPlaceholder="Cari no. order, catatan, jadwal, atau status..."
            emptyMessage="Tidak ada antrean yang cocok dengan pencarian atau filter."
            initialPageSize={10}
          />
        )}
      </section>

      {canViewAll && (
        <section className="card card-table">
          <div className="card-head card-head-pad">
            <div>
              <h2>Semua Pesanan Masuk</h2>
              <p>
                Riwayat lengkap pesanan dari storefront beserta info pembeli, pembayaran, dan
                pengiriman.
              </p>
            </div>
            <span className="chip-soft">{formatNumber(pesanan.length)} pesanan</span>
          </div>
          {pesananState.loading && !pesananState.data ? (
            <LoadingBlock label="Memuat daftar pesanan..." />
          ) : pesananState.error && !pesananState.data ? (
            <ErrorBlock message={pesananState.error} onRetry={pesananState.reload} />
          ) : (
            <DataTable<PesananRow>
              columns={pesananColumns}
              rows={pesanan}
              rowKey={(row) => row.id_pesanan}
              searchPlaceholder="Cari no. order, pembeli, metode bayar, atau status..."
              emptyMessage="Tidak ada pesanan yang cocok dengan pencarian atau filter."
              initialPageSize={10}
            />
          )}
        </section>
      )}
    </div>
  );
}
