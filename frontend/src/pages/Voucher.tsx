import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { VoucherStatusBadge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorBlock, LoadingBlock, Spinner } from '../components/StateBlocks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, errorMessage } from '../lib/api';
import { formatDate, formatNumber, formatRupiah, todayIso } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import type {
  BadgeClass,
  Voucher,
  VoucherPayload,
  VoucherStatusManual,
  VoucherTipe,
} from '../lib/types';
import { BADGE_CLASSES, VOUCHER_TIPE } from '../lib/types';

const ICON_PRESETS = ['🎁', '🧁', '🎂', '🍰', '🍩', '🛒', '🚚', '💸', '🏷️', '✨', '❤️', '🎉', '🎟️', '🤑'];

const BADGE_LABELS: Record<string, string> = {
  'badge-diskon': 'Diskon — nuansa burgundy',
  'badge-free': 'Gratis / free item — nuansa hijau',
  'badge-hemat': 'Paket hemat — nuansa amber',
  'badge-ongkir': 'Gratis ongkir — nuansa biru',
};

const TIPE_LABELS: Record<string, string> = {
  persen: 'Persen (%)',
  potongan: 'Nominal (Rp)',
  ongkir: 'Ongkir (Rp)',
};

interface VoucherFormState {
  kode_voucher: string;
  judul_promo: string;
  badge_teks: string;
  badge_class: BadgeClass;
  icon_promo: string;
  deskripsi_promo: string;
  tipe_potongan: VoucherTipe;
  nilai_potongan: string;
  min_belanja: string;
  kuota: string;
  tgl_mulai: string;
  tgl_berakhir: string;
  status_voucher: VoucherStatusManual;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function emptyForm(): VoucherFormState {
  return {
    kode_voucher: '',
    judul_promo: '',
    badge_teks: '',
    badge_class: 'badge-diskon',
    icon_promo: '🎁',
    deskripsi_promo: '',
    tipe_potongan: 'persen',
    nilai_potongan: '',
    min_belanja: '0',
    kuota: '10',
    tgl_mulai: todayIso(),
    tgl_berakhir: addDaysIso(30),
    status_voucher: 'Aktif',
  };
}

function formFromVoucher(v: Voucher): VoucherFormState {
  return {
    kode_voucher: v.kode_voucher,
    judul_promo: v.judul_promo,
    badge_teks: v.badge_teks,
    badge_class: (BADGE_CLASSES as readonly string[]).includes(v.badge_class)
      ? (v.badge_class as BadgeClass)
      : 'badge-diskon',
    icon_promo: v.icon_promo || '🎁',
    deskripsi_promo: v.deskripsi_promo ?? '',
    tipe_potongan: v.tipe_potongan,
    nilai_potongan: String(v.nilai_potongan),
    min_belanja: String(v.min_belanja),
    kuota: String(v.kuota),
    tgl_mulai: v.tgl_mulai,
    tgl_berakhir: v.tgl_berakhir,
    status_voucher: v.status_voucher,
  };
}

function potonganLabel(tipe: string, nilai: number): string {
  if (tipe === 'persen') return `${formatNumber(nilai, 1)}%`;
  return formatRupiah(nilai);
}

function tipeDescription(tipe: string): string {
  if (tipe === 'persen') return 'Diskon persentase';
  if (tipe === 'potongan') return 'Potongan nominal';
  return 'Subsidi ongkos kirim';
}

function buildPayload(form: VoucherFormState): { payload?: VoucherPayload; error?: string } {
  const kode = form.kode_voucher.trim().toUpperCase();
  if (!kode) return { error: 'Kode voucher wajib diisi.' };
  if (kode.length > 30) return { error: 'Kode voucher maksimal 30 karakter.' };
  if (/\s/.test(kode)) return { error: 'Kode voucher tidak boleh mengandung spasi.' };

  const judul = form.judul_promo.trim();
  if (!judul) return { error: 'Judul promo wajib diisi.' };
  if (judul.length > 100) return { error: 'Judul promo maksimal 100 karakter.' };

  const badgeTeks = form.badge_teks.trim();
  if (!badgeTeks) return { error: 'Teks badge wajib diisi.' };
  if (badgeTeks.length > 30) return { error: 'Teks badge maksimal 30 karakter.' };

  const nilai = Number(form.nilai_potongan);
  if (form.nilai_potongan.trim() === '' || !Number.isFinite(nilai) || nilai <= 0) {
    return { error: 'Nilai potongan harus lebih dari 0.' };
  }
  if (form.tipe_potongan === 'persen' && nilai > 100) {
    return { error: 'Nilai potongan persen maksimal 100.' };
  }

  const minBelanja = Number(form.min_belanja || '0');
  if (!Number.isFinite(minBelanja) || minBelanja < 0) {
    return { error: 'Minimum belanja tidak boleh negatif.' };
  }

  const kuota = Number(form.kuota);
  if (form.kuota.trim() === '' || !Number.isInteger(kuota) || kuota < 0) {
    return { error: 'Kuota harus berupa bilangan bulat 0 atau lebih.' };
  }

  if (!form.tgl_mulai || !form.tgl_berakhir) {
    return { error: 'Tanggal mulai dan tanggal berakhir wajib diisi.' };
  }
  if (form.tgl_berakhir < form.tgl_mulai) {
    return { error: 'Tanggal berakhir tidak boleh lebih awal dari tanggal mulai.' };
  }

  return {
    payload: {
      kode_voucher: kode,
      judul_promo: judul,
      badge_teks: badgeTeks,
      badge_class: form.badge_class,
      icon_promo: form.icon_promo.trim() || '🎁',
      deskripsi_promo: form.deskripsi_promo.trim(),
      tipe_potongan: form.tipe_potongan,
      nilai_potongan: nilai,
      min_belanja: minBelanja,
      kuota,
      tgl_mulai: form.tgl_mulai,
      tgl_berakhir: form.tgl_berakhir,
      status_voucher: form.status_voucher,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Modal Form Voucher (tambah & edit)                                  */
/* ------------------------------------------------------------------ */

function VoucherFormModal({
  mode,
  voucher,
  onClose,
  onDone,
}: {
  mode: 'create' | 'edit';
  voucher?: Voucher;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<VoucherFormState>(() =>
    voucher ? formFromVoucher(voucher) : emptyForm(),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const formId = mode === 'create' ? 'voucher-create-form' : 'voucher-edit-form';

  const setField = <K extends keyof VoucherFormState>(key: K, value: VoucherFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (formError) setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const built = buildPayload(form);
    if (built.error || !built.payload) {
      setFormError(built.error ?? 'Data voucher belum lengkap.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const res =
        mode === 'create'
          ? await api.post<{ message: string; id_voucher: number }>('/voucher', built.payload)
          : await api.put<{ message: string }>(`/voucher/${voucher?.id_voucher}`, built.payload);
      toast.success(res.message || 'Voucher berhasil disimpan.');
      onDone(res.message || 'Voucher berhasil disimpan.');
    } catch (err) {
      const msg = errorMessage(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const nilaiNum = Number(form.nilai_potongan);
  const previewNilai = Number.isFinite(nilaiNum) && nilaiNum > 0 ? nilaiNum : 0;

  return (
    <Modal
      open
      size="lg"
      title={mode === 'create' ? 'Buat Voucher Baru' : `Edit Voucher ${voucher?.kode_voucher ?? ''}`}
      subtitle={
        mode === 'create'
          ? 'Atur kode, badge, ikon, aturan potongan, kuota, dan periode berlaku kupon.'
          : 'Perbarui detail kupon. Status otomatis dihitung dari status manual, kuota, dan tanggal berlaku.'
      }
      onClose={onClose}
      busy={submitting}
      footer={
        <>
          {formError && (
            <span className="foot-error" role="alert">
              <AlertCircle size={15} aria-hidden="true" /> {formError}
            </span>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={submitting}>
            Batal
          </button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={submitting}>
            {submitting ? <Spinner size={16} /> : <Check size={16} aria-hidden="true" />}
            {submitting
              ? 'Menyimpan...'
              : mode === 'create'
                ? 'Simpan Voucher'
                : 'Simpan Perubahan'}
          </button>
        </>
      }
    >
      <form id={formId} className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <label className="field">
            <span className="field-label">
              Kode voucher <em>*</em>
            </span>
            <input
              type="text"
              className="mono uppercase"
              value={form.kode_voucher}
              maxLength={30}
              disabled={submitting}
              placeholder="contoh: MANISBARU"
              onChange={(event) => setField('kode_voucher', event.target.value.toUpperCase())}
            />
            <span className="field-hint">Otomatis disimpan dalam huruf kapital, tanpa spasi.</span>
          </label>

          <label className="field">
            <span className="field-label">
              Judul promo <em>*</em>
            </span>
            <input
              type="text"
              value={form.judul_promo}
              maxLength={100}
              disabled={submitting}
              placeholder="contoh: Voucher Pelanggan Baru"
              onChange={(event) => setField('judul_promo', event.target.value)}
            />
          </label>

          <label className="field">
            <span className="field-label">
              Teks badge <em>*</em>
            </span>
            <input
              type="text"
              value={form.badge_teks}
              maxLength={30}
              disabled={submitting}
              placeholder="contoh: Diskon 15%"
              onChange={(event) => setField('badge_teks', event.target.value)}
            />
          </label>

          <label className="field">
            <span className="field-label">Gaya badge</span>
            <select
              value={form.badge_class}
              disabled={submitting}
              onChange={(event) => setField('badge_class', event.target.value as BadgeClass)}
            >
              {BADGE_CLASSES.map((cls) => (
                <option value={cls} key={cls}>
                  {BADGE_LABELS[cls] ?? cls}
                </option>
              ))}
            </select>
            <span className="field-preview">
              Pratinjau: <span className={`voucher-badge ${form.badge_class}`}>{form.badge_teks || 'Teks badge'}</span>
            </span>
          </label>

          <div className="field span-2">
            <span className="field-label">Ikon promo</span>
            <div className="icon-picker-row">
              <div className="icon-picker" role="group" aria-label="Pilihan ikon promo">
                {ICON_PRESETS.map((icon) => (
                  <button
                    type="button"
                    key={icon}
                    className={`icon-opt${form.icon_promo === icon ? ' is-active' : ''}`}
                    onClick={() => setField('icon_promo', icon)}
                    disabled={submitting}
                    aria-label={`Pilih ikon ${icon}`}
                    aria-pressed={form.icon_promo === icon}
                  >
                    {icon}
                  </button>
                ))}
              </div>
              <label className="icon-custom">
                <span>Kustom</span>
                <input
                  type="text"
                  value={form.icon_promo}
                  maxLength={10}
                  disabled={submitting}
                  onChange={(event) => setField('icon_promo', event.target.value)}
                  aria-label="Ikon promo kustom"
                />
              </label>
            </div>
          </div>

          <label className="field span-2">
            <span className="field-label">Deskripsi promo</span>
            <textarea
              rows={2}
              value={form.deskripsi_promo}
              maxLength={255}
              disabled={submitting}
              placeholder="Jelaskan ketentuan singkat promo untuk pelanggan..."
              onChange={(event) => setField('deskripsi_promo', event.target.value)}
            />
          </label>

          <label className="field">
            <span className="field-label">
              Tipe potongan <em>*</em>
            </span>
            <select
              value={form.tipe_potongan}
              disabled={submitting}
              onChange={(event) => setField('tipe_potongan', event.target.value as VoucherTipe)}
            >
              {VOUCHER_TIPE.map((tipe) => (
                <option value={tipe} key={tipe}>
                  {TIPE_LABELS[tipe]}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">
              Nilai potongan <em>*</em>
            </span>
            <div className={`input-affix${form.tipe_potongan === 'persen' ? ' affix-suffix' : ' affix-prefix'}`}>
              {form.tipe_potongan !== 'persen' && <span>Rp</span>}
              <input
                type="number"
                min={form.tipe_potongan === 'persen' ? 1 : 500}
                max={form.tipe_potongan === 'persen' ? 100 : undefined}
                step={form.tipe_potongan === 'persen' ? 1 : 500}
                value={form.nilai_potongan}
                disabled={submitting}
                placeholder={form.tipe_potongan === 'persen' ? '15' : '15000'}
                onFocus={(event) => event.target.select()}
                onChange={(event) => setField('nilai_potongan', event.target.value)}
              />
              {form.tipe_potongan === 'persen' && <span>%</span>}
            </div>
            <span className="field-hint">
              {form.tipe_potongan === 'persen'
                ? 'Persentase diskon 1–100%.'
                : 'Nominal potongan dalam Rupiah.'}
            </span>
          </label>

          <label className="field">
            <span className="field-label">Minimum belanja</span>
            <div className="input-affix affix-prefix">
              <span>Rp</span>
              <input
                type="number"
                min={0}
                step={1000}
                value={form.min_belanja}
                disabled={submitting}
                onFocus={(event) => event.target.select()}
                onChange={(event) => setField('min_belanja', event.target.value)}
              />
            </div>
            <span className="field-hint">Isi 0 bila tanpa minimum belanja.</span>
          </label>

          <label className="field">
            <span className="field-label">Kuota</span>
            <input
              type="number"
              min={0}
              step={1}
              value={form.kuota}
              disabled={submitting}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setField('kuota', event.target.value)}
            />
            <span className="field-hint">Kuota 0 membuat status menjadi “Kuota Habis”.</span>
          </label>

          <label className="field">
            <span className="field-label">
              Tanggal mulai <em>*</em>
            </span>
            <input
              type="date"
              value={form.tgl_mulai}
              disabled={submitting}
              onChange={(event) => setField('tgl_mulai', event.target.value)}
            />
          </label>

          <label className="field">
            <span className="field-label">
              Tanggal berakhir <em>*</em>
            </span>
            <input
              type="date"
              value={form.tgl_berakhir}
              disabled={submitting}
              onChange={(event) => setField('tgl_berakhir', event.target.value)}
            />
          </label>

          <label className="field">
            <span className="field-label">Status manual</span>
            <select
              value={form.status_voucher}
              disabled={submitting}
              onChange={(event) =>
                setField('status_voucher', event.target.value as VoucherStatusManual)
              }
            >
              <option value="Aktif">Aktif</option>
              <option value="Nonaktif">Nonaktif</option>
            </select>
          </label>
        </div>

        <div className="voucher-preview">
          <span className="voucher-preview-label">Pratinjau kupon</span>
          <div className="voucher-preview-card">
            <span className="voucher-icon voucher-icon-lg" aria-hidden="true">
              {form.icon_promo || '🎁'}
            </span>
            <div className="voucher-preview-body">
              <div className="voucher-title-row">
                <strong>{form.judul_promo || 'Judul promo'}</strong>
                <span className={`voucher-badge ${form.badge_class}`}>
                  {form.badge_teks || 'Teks badge'}
                </span>
              </div>
              <span className="voucher-preview-code mono">{form.kode_voucher || 'KODEVOUCHER'}</span>
              <span className="voucher-preview-desc">
                {form.deskripsi_promo || 'Deskripsi singkat promo akan tampil di sini.'}
              </span>
              <span className="voucher-preview-meta">
                Potongan {potonganLabel(form.tipe_potongan, previewNilai)}
                {Number(form.min_belanja) > 0 && ` · min. ${formatRupiah(form.min_belanja)}`}
                {` · kuota ${form.kuota || '0'}`}
                {form.tgl_mulai && form.tgl_berakhir
                  ? ` · ${formatDate(form.tgl_mulai)} – ${formatDate(form.tgl_berakhir)}`
                  : ''}
              </span>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Halaman Voucher                                                     */
/* ------------------------------------------------------------------ */

export default function VoucherPage() {
  const { can } = useAuth();
  const toast = useToast();
  const canManage = can('manage_voucher');
  const { data, loading, error, reload } = useFetch<Voucher[]>('/voucher');
  const [modal, setModal] = useState<{ mode: 'create' } | { mode: 'edit'; voucher: Voucher } | null>(
    null,
  );
  const [deleting, setDeleting] = useState<Voucher | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const rows = data ?? [];

  const summary = {
    total: rows.length,
    aktif: rows.filter((row) => row.status_otomatis === 'Aktif Berjalan').length,
    belum: rows.filter((row) => row.status_otomatis === 'Belum Mulai').length,
    lainnya: rows.filter(
      (row) =>
        row.status_otomatis === 'Kedaluwarsa (Expired)' ||
        row.status_otomatis === 'Nonaktif Manual' ||
        row.status_otomatis === 'Kuota Habis',
    ).length,
  };

  const confirmDelete = async () => {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const res = await api.delete<{ message: string }>(`/voucher/${deleting.id_voucher}`);
      toast.success(res.message || `Voucher ${deleting.kode_voucher} berhasil dihapus.`);
      setDeleting(null);
      reload();
    } catch (err) {
      const msg = errorMessage(err);
      setDeleteError(msg);
      toast.error(msg);
    } finally {
      setDeleteBusy(false);
    }
  };

  const columns: DataTableColumn<Voucher>[] = [
    {
      key: 'judul_promo',
      header: 'Voucher & Promo',
      minWidth: 264,
      value: (row) => row.judul_promo,
      search: (row) =>
        `${row.kode_voucher} ${row.judul_promo} ${row.badge_teks} ${row.deskripsi_promo} ${row.icon_promo}`,
      render: (row) => (
        <div className="voucher-cell">
          <span className="voucher-icon" aria-hidden="true">
            {row.icon_promo || '🎟️'}
          </span>
          <div className="cell-main">
            <div className="voucher-title-row">
              <strong>{row.judul_promo}</strong>
              <span className={`voucher-badge ${row.badge_class}`}>{row.badge_teks}</span>
            </div>
            <span className="cell-sub mono">{row.kode_voucher}</span>
            {row.deskripsi_promo && (
              <span className="cell-sub" title={row.deskripsi_promo}>
                {row.deskripsi_promo}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'tipe_potongan',
      header: 'Potongan',
      minWidth: 126,
      value: (row) => row.tipe_potongan,
      filterable: true,
      filterOptions: [...VOUCHER_TIPE],
      filterLabels: TIPE_LABELS,
      filterLabel: 'Tipe Potongan',
      render: (row) => (
        <div className="cell-main">
          <strong>{potonganLabel(row.tipe_potongan, row.nilai_potongan)}</strong>
          <span className="cell-sub">{tipeDescription(row.tipe_potongan)}</span>
        </div>
      ),
    },
    {
      key: 'min_belanja',
      header: 'Min. Belanja',
      align: 'right',
      minWidth: 112,
      value: (row) => row.min_belanja,
      render: (row) =>
        row.min_belanja > 0 ? (
          <span className="money">{formatRupiah(row.min_belanja)}</span>
        ) : (
          <span className="muted">Tanpa min.</span>
        ),
    },
    {
      key: 'kuota',
      header: 'Kuota',
      align: 'center',
      minWidth: 70,
      value: (row) => row.kuota,
      render: (row) => (
        <span className={`kuota-pill${row.kuota <= 0 ? ' is-empty' : ''}`}>
          {formatNumber(row.kuota)}
        </span>
      ),
    },
    {
      key: 'periode',
      header: 'Periode Berlaku',
      minWidth: 126,
      value: (row) => `${row.tgl_mulai} ${row.tgl_berakhir}`,
      render: (row) => (
        <div className="cell-main">
          <strong>{formatDate(row.tgl_mulai)}</strong>
          <span className="cell-sub">s.d. {formatDate(row.tgl_berakhir)}</span>
          <span className="cell-sub">Manual: {row.status_voucher}</span>
        </div>
      ),
    },
    {
      key: 'status_otomatis',
      header: 'Status Otomatis',
      minWidth: 146,
      value: (row) => row.status_otomatis,
      filterable: true,
      filterLabel: 'Status',
      filterOptions: [
        'Aktif Berjalan',
        'Belum Mulai',
        'Kuota Habis',
        'Kedaluwarsa (Expired)',
        'Nonaktif Manual',
      ],
      render: (row) => <VoucherStatusBadge status={row.status_otomatis} />,
    },
  ];

  if (canManage) {
    columns.push({
      key: 'aksi',
      header: 'Aksi',
      align: 'right',
      minWidth: 168,
      render: (row) => (
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setModal({ mode: 'edit', voucher: row })}
          >
            <Pencil size={14} aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            className="btn btn-danger-ghost btn-sm"
            onClick={() => {
              setDeleteError(null);
              setDeleting(row);
            }}
          >
            <Trash2 size={14} aria-hidden="true" />
            Hapus
          </button>
        </div>
      ),
    });
  }

  return (
    <div className="page">
      <PageHeader
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={reload}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'spin' : undefined} aria-hidden="true" />
              Muat Ulang
            </button>
            {canManage && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setModal({ mode: 'create' })}
              >
                <Plus size={16} aria-hidden="true" />
                Buat Voucher
              </button>
            )}
          </>
        }
      />

      {!canManage && (
        <div className="info-banner">
          <AlertCircle size={16} aria-hidden="true" />
          <span>
            Mode baca saja — hanya Administrator yang dapat membuat, mengubah, atau menghapus
            voucher promo.
          </span>
        </div>
      )}

      <div className="stat-strip">
        <div className="stat-chip">
          <span>Total voucher</span>
          <strong>{formatNumber(summary.total)}</strong>
        </div>
        <div className="stat-chip">
          <span>Aktif berjalan</span>
          <strong>{formatNumber(summary.aktif)}</strong>
        </div>
        <div className="stat-chip">
          <span>Belum mulai</span>
          <strong>{formatNumber(summary.belum)}</strong>
        </div>
        <div className="stat-chip">
          <span>Kedaluwarsa / nonaktif</span>
          <strong>{formatNumber(summary.lainnya)}</strong>
        </div>
      </div>

      <section className="card card-table">
        {loading && !data ? (
          <LoadingBlock label="Memuat daftar voucher..." />
        ) : error && !data ? (
          <ErrorBlock message={error} onRetry={reload} />
        ) : (
          <DataTable<Voucher>
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id_voucher}
            searchPlaceholder="Cari kode, judul promo, badge, atau deskripsi..."
            emptyMessage="Tidak ada voucher yang cocok dengan pencarian atau filter."
            initialPageSize={10}
          />
        )}
      </section>

      {modal?.mode === 'create' && (
        <VoucherFormModal
          mode="create"
          onClose={() => setModal(null)}
          onDone={() => {
            setModal(null);
            reload();
          }}
        />
      )}

      {modal?.mode === 'edit' && (
        <VoucherFormModal
          mode="edit"
          voucher={modal.voucher}
          onClose={() => setModal(null)}
          onDone={() => {
            setModal(null);
            reload();
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Voucher?"
        confirmLabel="Ya, Hapus Voucher"
        loading={deleteBusy}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onClose={() => {
          if (!deleteBusy) setDeleting(null);
        }}
        message={
          deleting ? (
            <>
              <p>
                Voucher <strong>{deleting.kode_voucher}</strong> — {deleting.judul_promo} akan
                dihapus permanen.
              </p>
              <p className="confirm-note">
                Pesanan yang pernah memakai voucher ini akan dilepas relasinya
                (<code>id_voucher</code> dikosongkan), sedangkan nilai diskon pada pesanan tetap
                tersimpan.
              </p>
            </>
          ) : null
        }
      />
    </div>
  );
}
