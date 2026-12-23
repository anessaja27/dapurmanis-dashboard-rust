import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { Badge, PorsiPill } from '../components/Badge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ProductThumb } from '../components/ProductThumb';
import { ErrorBlock, LoadingBlock, Spinner } from '../components/StateBlocks';
import { useToast } from '../context/ToastContext';
import { api, errorMessage } from '../lib/api';
import { formatNumber, formatRupiah, truncate } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import type { Kategori, PorsiInput, ProdukAdmin } from '../lib/types';

type PorsiKey = 'slice' | 'half' | 'whole';

interface PorsiState {
  aktif: boolean;
  nama_porsi: string;
  keterangan_porsi: string;
  harga_modal: string;
  harga_jual: string;
  stok: string;
}

type PorsiMap = Record<PorsiKey, PorsiState>;

const PORSI_ORDER: PorsiKey[] = ['slice', 'half', 'whole'];

const PORSI_META: Record<PorsiKey, { label: string; desc: string; defaults: Omit<PorsiState, 'aktif'> }> = {
  slice: {
    label: 'Slice',
    desc: 'Porsi personal / satuan',
    defaults: {
      nama_porsi: 'Per Slice / 1 Pcs Satuan',
      keterangan_porsi: 'Porsi personal / satuan',
      harga_modal: '15000',
      harga_jual: '25000',
      stok: '25',
    },
  },
  half: {
    label: 'Half',
    desc: 'Porsi sedang / 2–3 orang',
    defaults: {
      nama_porsi: '1/2 Porsi / Box Sedang',
      keterangan_porsi: 'Porsi sedang / 2-3 orang',
      harga_modal: '38000',
      harga_jual: '60000',
      stok: '15',
    },
  },
  whole: {
    label: 'Whole',
    desc: 'Paket utuh spesial',
    defaults: {
      nama_porsi: '1 Porsi Utuh / 1 Kotak',
      keterangan_porsi: 'Paket utuh spesial',
      harga_modal: '75000',
      harga_jual: '125000',
      stok: '10',
    },
  },
};

function initialPorsi(): PorsiMap {
  return {
    slice: { aktif: true, ...PORSI_META.slice.defaults },
    half: { aktif: false, ...PORSI_META.half.defaults },
    whole: { aktif: false, ...PORSI_META.whole.defaults },
  };
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_EXT = /\.(jpe?g|png|webp|gif)$/i;
const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

function validateImageFile(file: File): string | null {
  const extOk = ACCEPTED_EXT.test(file.name);
  const typeOk = ACCEPTED_TYPES.includes(file.type.toLowerCase());
  if (!extOk || (file.type !== '' && !typeOk)) {
    return 'Format gambar harus JPG, JPEG, PNG, WEBP, atau GIF.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'Ukuran gambar terlalu besar. Maksimal 5 MB.';
  }
  if (file.size === 0) {
    return 'File gambar kosong.';
  }
  return null;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/* ------------------------------------------------------------------ */
/* Modal Tambah Produk                                                 */
/* ------------------------------------------------------------------ */

function CreateProdukModal({
  kategori,
  onClose,
  onCreated,
}: {
  kategori: Kategori[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const toast = useToast();
  const [idKategori, setIdKategori] = useState('');
  const [nama, setNama] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [porsi, setPorsi] = useState<PorsiMap>(initialPorsi);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const acceptFile = (next: File | null | undefined) => {
    if (!next) return;
    const problem = validateImageFile(next);
    if (problem) {
      setFileError(problem);
      return;
    }
    setFileError(null);
    setFormError(null);
    setFile(next);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(next);
    });
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragOver(false);
    if (submitting) return;
    acceptFile(event.dataTransfer.files?.[0]);
  };

  const updatePorsi = (key: PorsiKey, patch: Partial<PorsiState>) => {
    setPorsi((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
    if (formError) setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (!idKategori) {
      setFormError('Pilih kategori produk terlebih dahulu.');
      return;
    }
    if (!nama.trim()) {
      setFormError('Nama produk wajib diisi.');
      return;
    }
    if (nama.trim().length > 150) {
      setFormError('Nama produk maksimal 150 karakter.');
      return;
    }
    if (!file) {
      setFormError('Gambar produk wajib diunggah (JPG, PNG, WEBP, atau GIF, maks. 5 MB).');
      return;
    }

    const activeKeys = PORSI_ORDER.filter((key) => porsi[key].aktif);
    if (activeKeys.length === 0) {
      setFormError('Pilih minimal 1 varian porsi (Slice, Half, atau Whole) untuk produk baru.');
      return;
    }

    const porsiPayload: PorsiInput[] = [];
    for (const key of activeKeys) {
      const item = porsi[key];
      const label = PORSI_META[key].label;
      if (!item.nama_porsi.trim()) {
        setFormError(`Nama porsi ${label} wajib diisi.`);
        return;
      }
      const modal = Number(item.harga_modal);
      const jual = Number(item.harga_jual);
      const stok = Number(item.stok);
      if (item.harga_modal.trim() === '' || !Number.isFinite(modal) || modal < 0) {
        setFormError(`Harga modal porsi ${label} tidak boleh negatif.`);
        return;
      }
      if (item.harga_jual.trim() === '' || !Number.isFinite(jual) || jual <= 0) {
        setFormError(`Harga jual porsi ${label} harus lebih dari 0.`);
        return;
      }
      if (item.stok.trim() === '' || !Number.isInteger(stok) || stok < 0) {
        setFormError(`Stok porsi ${label} harus bilangan bulat 0 atau lebih.`);
        return;
      }
      porsiPayload.push({
        kode_porsi: key,
        nama_porsi: item.nama_porsi.trim(),
        keterangan_porsi: item.keterangan_porsi.trim(),
        harga_modal: modal,
        harga_jual: jual,
        stok,
      });
    }

    const formData = new FormData();
    formData.append('id_kategori', idKategori);
    formData.append('nama_produk', nama.trim());
    formData.append('deskripsi', deskripsi.trim());
    formData.append('porsi', JSON.stringify(porsiPayload));
    formData.append('gambar_file', file);

    setSubmitting(true);
    try {
      const res = await api.postForm<{ message: string; id_produk: number; gambar: string }>(
        '/produk',
        formData,
      );
      toast.success(res.message || 'Produk baru berhasil ditambahkan.');
      onCreated();
    } catch (err) {
      const msg = errorMessage(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      size="xl"
      title="Tambah Produk Baru"
      subtitle="Lengkapi informasi produk, unggah gambar, lalu aktifkan minimal satu varian porsi."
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
          <button type="submit" form="produk-create-form" className="btn btn-primary" disabled={submitting}>
            {submitting ? <Spinner size={16} /> : <Plus size={16} aria-hidden="true" />}
            {submitting ? 'Menyimpan...' : 'Simpan Produk'}
          </button>
        </>
      }
    >
      <form id="produk-create-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="form-section">
          <div className="form-section-title">
            <span className="step-num">1</span> Informasi Produk
          </div>
          <div className="form-grid">
            <label className="field">
              <span className="field-label">
                Kategori <em>*</em>
              </span>
              <select
                value={idKategori}
                onChange={(event) => {
                  setIdKategori(event.target.value);
                  if (formError) setFormError(null);
                }}
                disabled={submitting}
              >
                <option value="">Pilih kategori</option>
                {kategori.map((kat) => (
                  <option value={kat.id_kategori} key={kat.id_kategori}>
                    {kat.nama_kategori}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">
                Nama produk <em>*</em>
              </span>
              <input
                type="text"
                value={nama}
                onChange={(event) => {
                  setNama(event.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="contoh: Brownies Fudgy Almond"
                maxLength={150}
                disabled={submitting}
              />
            </label>
            <label className="field span-2">
              <span className="field-label">Deskripsi produk</span>
              <textarea
                rows={3}
                value={deskripsi}
                onChange={(event) => setDeskripsi(event.target.value)}
                placeholder="Ceritakan keunggulan, bahan, atau ukuran produk..."
                disabled={submitting}
              />
            </label>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">
            <span className="step-num">2</span> Gambar Produk
          </div>
          <label
            className={`upload-zone${dragOver ? ' is-drag' : ''}${file ? ' has-file' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              if (!submitting) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              disabled={submitting}
              onChange={(event) => {
                acceptFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
            {previewUrl && file ? (
              <div className="upload-filled">
                <img src={previewUrl} alt="Pratinjau gambar produk" className="upload-preview" />
                <div className="upload-filled-meta">
                  <strong>{file.name}</strong>
                  <span>
                    {formatBytes(file.size)} · {file.type || 'gambar'}
                  </span>
                  <span className="upload-cta">
                    <ImagePlus size={15} aria-hidden="true" /> Klik atau seret gambar lain untuk
                    mengganti
                  </span>
                </div>
              </div>
            ) : (
              <div className="upload-empty">
                <span className="upload-icon" aria-hidden="true">
                  <UploadCloud size={26} />
                </span>
                <strong>Klik untuk memilih gambar atau seret file ke area ini</strong>
                <span>Format JPG, JPEG, PNG, WEBP, atau GIF · maksimal 5 MB</span>
              </div>
            )}
          </label>
          {fileError && (
            <div className="form-alert" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{fileError}</span>
            </div>
          )}
        </div>

        <div className="form-section">
          <div className="form-section-title">
            <span className="step-num">3</span> Varian Porsi
            <small>Aktifkan minimal satu porsi, lalu atur nama, harga, dan stok.</small>
          </div>
          <div className="porsi-list">
            {PORSI_ORDER.map((key) => {
              const meta = PORSI_META[key];
              const item = porsi[key];
              const modal = Number(item.harga_modal);
              const jual = Number(item.harga_jual);
              const marginValid =
                item.harga_modal.trim() !== '' &&
                item.harga_jual.trim() !== '' &&
                Number.isFinite(modal) &&
                Number.isFinite(jual);
              const margin = jual - modal;
              return (
                <div className={`porsi-card${item.aktif ? ' is-active' : ''}`} key={key}>
                  <label className="porsi-toggle">
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={item.aktif}
                      disabled={submitting}
                      onChange={(event) => updatePorsi(key, { aktif: event.target.checked })}
                    />
                    <span className="porsi-check" aria-hidden="true">
                      {item.aktif && <Check size={14} strokeWidth={3} />}
                    </span>
                    <span className="porsi-toggle-text">
                      <strong>
                        {meta.label} <small>{meta.desc}</small>
                      </strong>
                    </span>
                    <PorsiPill kode={key} />
                  </label>

                  {item.aktif && (
                    <div className="porsi-fields">
                      <label className="field span-2">
                        <span className="field-label">Nama porsi</span>
                        <input
                          type="text"
                          value={item.nama_porsi}
                          maxLength={100}
                          disabled={submitting}
                          onChange={(event) => updatePorsi(key, { nama_porsi: event.target.value })}
                          placeholder="contoh: Per Slice / 1 Pcs Satuan"
                        />
                      </label>
                      <label className="field span-2">
                        <span className="field-label">Keterangan porsi</span>
                        <input
                          type="text"
                          value={item.keterangan_porsi}
                          maxLength={150}
                          disabled={submitting}
                          onChange={(event) =>
                            updatePorsi(key, { keterangan_porsi: event.target.value })
                          }
                          placeholder="contoh: Porsi personal / satuan"
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">Harga modal (Rp)</span>
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={item.harga_modal}
                          disabled={submitting}
                          onFocus={(event) => event.target.select()}
                          onChange={(event) =>
                            updatePorsi(key, { harga_modal: event.target.value })
                          }
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">Harga jual (Rp)</span>
                        <input
                          type="number"
                          min={1}
                          step={500}
                          value={item.harga_jual}
                          disabled={submitting}
                          onFocus={(event) => event.target.select()}
                          onChange={(event) => updatePorsi(key, { harga_jual: event.target.value })}
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">Stok</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={item.stok}
                          disabled={submitting}
                          onFocus={(event) => event.target.select()}
                          onChange={(event) => updatePorsi(key, { stok: event.target.value })}
                        />
                      </label>
                      <div className="porsi-margin">
                        <span>Margin per porsi</span>
                        <strong className={marginValid ? (margin >= 0 ? 'margin-pos' : 'margin-neg') : ''}>
                          {marginValid ? formatRupiah(margin) : '—'}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Modal Edit Produk                                                   */
/* ------------------------------------------------------------------ */

function EditProdukModal({
  produk,
  onClose,
  onSaved,
}: {
  produk: ProdukAdmin;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [nama, setNama] = useState(produk.nama_produk);
  const [deskripsi, setDeskripsi] = useState(produk.deskripsi ?? '');
  const [status, setStatus] = useState<'Aktif' | 'Nonaktif'>(produk.status_aktif);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    if (!nama.trim()) {
      setError('Nama produk wajib diisi.');
      return;
    }
    if (nama.trim().length > 150) {
      setError('Nama produk maksimal 150 karakter.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.put<{ message: string }>(`/produk/${produk.id_produk}`, {
        nama_produk: nama.trim(),
        deskripsi: deskripsi.trim(),
        status_aktif: status,
      });
      toast.success(res.message || 'Produk berhasil diperbarui.');
      onSaved();
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      size="md"
      title="Edit Produk"
      subtitle={`Perbarui informasi produk #${produk.id_produk}.`}
      onClose={onClose}
      busy={submitting}
      footer={
        <>
          {error && (
            <span className="foot-error" role="alert">
              <AlertCircle size={15} aria-hidden="true" /> {error}
            </span>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={submitting}>
            Batal
          </button>
          <button type="submit" form="produk-edit-form" className="btn btn-primary" disabled={submitting}>
            {submitting ? <Spinner size={16} /> : <Check size={16} aria-hidden="true" />}
            {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </>
      }
    >
      <form id="produk-edit-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="edit-produk-head">
          <ProductThumb src={produk.gambar} alt={produk.nama_produk} size={72} />
          <div>
            <strong>{produk.nama_produk}</strong>
            <span>
              #{produk.id_produk} · {produk.nama_kategori}
            </span>
          </div>
        </div>
        <div className="form-grid">
          <label className="field span-2">
            <span className="field-label">
              Nama produk <em>*</em>
            </span>
            <input
              type="text"
              value={nama}
              maxLength={150}
              disabled={submitting}
              onChange={(event) => {
                setNama(event.target.value);
                if (error) setError(null);
              }}
            />
          </label>
          <label className="field span-2">
            <span className="field-label">Deskripsi produk</span>
            <textarea
              rows={4}
              value={deskripsi}
              disabled={submitting}
              onChange={(event) => setDeskripsi(event.target.value)}
            />
          </label>
          <label className="field span-2">
            <span className="field-label">Status produk</span>
            <select
              value={status}
              disabled={submitting}
              onChange={(event) => setStatus(event.target.value as 'Aktif' | 'Nonaktif')}
            >
              <option value="Aktif">Aktif — tampil di storefront</option>
              <option value="Nonaktif">Nonaktif — disembunyikan dari storefront</option>
            </select>
          </label>
        </div>
        <div className="info-banner info-banner-inline">
          <AlertCircle size={16} aria-hidden="true" />
          <span>
            Harga, stok, dan varian porsi dapat diubah melalui menu <strong>Katalog &amp; Harga</strong>.
            Gambar produk tidak dapat diganti dari form ini.
          </span>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Halaman Produk                                                      */
/* ------------------------------------------------------------------ */

export default function Produk() {
  const toast = useToast();
  const produkState = useFetch<ProdukAdmin[]>('/produk');
  const kategoriState = useFetch<Kategori[]>('/kategori');
  const [modal, setModal] = useState<{ mode: 'create' } | { mode: 'edit'; produk: ProdukAdmin } | null>(
    null,
  );
  const [deleting, setDeleting] = useState<ProdukAdmin | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const rows = produkState.data ?? [];
  const kategori = kategoriState.data ?? [];

  const handleReload = () => {
    produkState.reload();
    if (!kategoriState.data) kategoriState.reload();
  };

  const openDelete = (produk: ProdukAdmin) => {
    setDeleteError(null);
    setDeleting(produk);
  };

  const confirmDelete = async () => {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const res = await api.delete<{ message: string }>(`/produk/${deleting.id_produk}`);
      toast.success(res.message || `Produk "${deleting.nama_produk}" berhasil dihapus.`);
      setDeleting(null);
      produkState.reload();
    } catch (err) {
      const msg = errorMessage(err);
      setDeleteError(msg);
      toast.error(msg);
    } finally {
      setDeleteBusy(false);
    }
  };

  const columns: DataTableColumn<ProdukAdmin>[] = [
    {
      key: 'nama_produk',
      header: 'Produk',
      minWidth: 280,
      value: (row) => row.nama_produk,
      search: (row) => `${row.nama_produk} ${row.deskripsi} ${row.nama_kategori} ${row.status_aktif}`,
      render: (row) => (
        <div className="produk-cell">
          <ProductThumb src={row.gambar} alt={row.nama_produk} size={48} />
          <div className="cell-main">
            <strong>{row.nama_produk}</strong>
            <span className="cell-sub" title={row.deskripsi}>
              {truncate(row.deskripsi, 64) || 'Tanpa deskripsi'}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'nama_kategori',
      header: 'Kategori',
      minWidth: 150,
      value: (row) => row.nama_kategori,
      filterable: true,
      render: (row) => <span className="chip-cat">{row.nama_kategori}</span>,
    },
    {
      key: 'status_aktif',
      header: 'Status',
      minWidth: 110,
      value: (row) => row.status_aktif,
      filterable: true,
      filterOptions: ['Aktif', 'Nonaktif'],
      render: (row) => (
        <Badge tone={row.status_aktif === 'Aktif' ? 'success' : 'neutral'} dot>
          {row.status_aktif}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      align: 'right',
      minWidth: 165,
      render: (row) => (
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setModal({ mode: 'edit', produk: row })}
          >
            <Pencil size={14} aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            className="btn btn-danger-ghost btn-sm"
            onClick={() => openDelete(row)}
          >
            <Trash2 size={14} aria-hidden="true" />
            Hapus
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="page">
      <PageHeader
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleReload}
              disabled={produkState.loading}
            >
              <RefreshCw
                size={15}
                className={produkState.loading ? 'spin' : undefined}
                aria-hidden="true"
              />
              Muat Ulang
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setModal({ mode: 'create' })}
            >
              <Plus size={16} aria-hidden="true" />
              Tambah Produk
            </button>
          </>
        }
      />

      <div className="stat-strip">
        <div className="stat-chip">
          <span>Total produk</span>
          <strong>{formatNumber(rows.length)}</strong>
        </div>
        <div className="stat-chip">
          <span>Produk aktif</span>
          <strong>{formatNumber(rows.filter((row) => row.status_aktif === 'Aktif').length)}</strong>
        </div>
        <div className="stat-chip">
          <span>Produk nonaktif</span>
          <strong>{formatNumber(rows.filter((row) => row.status_aktif === 'Nonaktif').length)}</strong>
        </div>
      </div>

      <section className="card card-table">
        {produkState.loading && !produkState.data ? (
          <LoadingBlock label="Memuat daftar produk..." />
        ) : produkState.error && !produkState.data ? (
          <ErrorBlock message={produkState.error} onRetry={handleReload} />
        ) : (
          <DataTable<ProdukAdmin>
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id_produk}
            searchPlaceholder="Cari nama produk, kategori, deskripsi, atau status..."
            emptyMessage="Tidak ada produk yang cocok dengan pencarian atau filter."
            initialPageSize={10}
          />
        )}
      </section>

      {modal?.mode === 'create' && (
        <CreateProdukModal
          kategori={kategori}
          onClose={() => setModal(null)}
          onCreated={() => {
            setModal(null);
            produkState.reload();
          }}
        />
      )}

      {modal?.mode === 'edit' && (
        <EditProdukModal
          produk={modal.produk}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            produkState.reload();
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Produk?"
        confirmLabel="Ya, Hapus Produk"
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
                Produk <strong>{deleting.nama_produk}</strong> beserta seluruh varian porsinya akan
                dihapus permanen dari database.
              </p>
              <p className="confirm-note">
                Produk yang sudah memiliki riwayat pesanan tidak dapat dihapus. Jika muncul pesan
                konflik, ubah status produk menjadi <strong>Nonaktif</strong> melalui tombol Edit.
              </p>
            </>
          ) : null
        }
      />
    </div>
  );
}
