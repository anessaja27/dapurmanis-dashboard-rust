import { useMemo, useState } from 'react';
import { Info, Lock, RefreshCw, RotateCcw, Save } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { PorsiPill } from '../components/Badge';
import { ErrorBlock, LoadingBlock, Spinner } from '../components/StateBlocks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, errorMessage } from '../lib/api';
import { formatNumber, formatRupiah, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import type { KatalogItem } from '../lib/types';

interface Draft {
  modal: string;
  jual: string;
  stok: string;
}

interface VarianPayload {
  harga_modal?: number;
  harga_jual?: number;
  stok?: number;
}

function draftFromRow(row: KatalogItem): Draft {
  return {
    modal: row.harga_modal !== null ? String(row.harga_modal) : '',
    jual: row.harga_jual !== null ? String(row.harga_jual) : '',
    stok: String(row.stok),
  };
}

export default function Katalog() {
  const { can } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload, setData } = useFetch<KatalogItem[]>('/katalog');
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  const hasViewAll = can('view_all');
  const canUpdatePrice = can('update_varian');
  const canUpdateStok = can('update_varian') || can('update_stok');
  const showSave = canUpdatePrice || canUpdateStok;

  const rows = data ?? [];

  const draftFor = (row: KatalogItem): Draft => drafts[row.id_varian] ?? draftFromRow(row);

  const isDirty = (row: KatalogItem): boolean => {
    const draft = drafts[row.id_varian];
    if (!draft) return false;
    if (canUpdatePrice) {
      if (
        toNumber(draft.modal) !== toNumber(row.harga_modal) ||
        toNumber(draft.jual) !== toNumber(row.harga_jual)
      ) {
        return true;
      }
    }
    return canUpdateStok && toNumber(draft.stok) !== row.stok;
  };

  const updateDraft = (row: KatalogItem, patch: Partial<Draft>) => {
    setDrafts((prev) => {
      const base = prev[row.id_varian] ?? draftFromRow(row);
      return { ...prev, [row.id_varian]: { ...base, ...patch } };
    });
  };

  const resetDraft = (row: KatalogItem) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[row.id_varian];
      return next;
    });
  };

  const handleReload = () => {
    setDrafts({});
    reload();
  };

  const submitPayload = async (row: KatalogItem, payload: VarianPayload) => {
    setSavingId(row.id_varian);
    try {
      const res = await api.patch<{ message: string }>(`/varian/${row.id_varian}`, payload);
      setData((prev) => {
        if (!prev) return prev;
        return prev.map((item) => {
          if (item.id_varian !== row.id_varian) return item;
          const nextModal = payload.harga_modal !== undefined ? payload.harga_modal : item.harga_modal;
          const nextJual = payload.harga_jual !== undefined ? payload.harga_jual : item.harga_jual;
          return {
            ...item,
            harga_modal: nextModal,
            harga_jual: nextJual,
            margin_keuntungan:
              nextJual !== null && nextModal !== null
                ? nextJual - nextModal
                : item.margin_keuntungan,
            stok: payload.stok !== undefined ? payload.stok : item.stok,
          };
        });
      });
      resetDraft(row);
      toast.success(res.message || `Varian #${row.id_varian} berhasil diperbarui.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleSave = async (row: KatalogItem) => {
    if (savingId !== null) return;
    if (!showSave) return;
    const draft = draftFor(row);

    if (!canUpdatePrice) {
      // Baker: hanya stok yang boleh dikirim.
      const stok = Number(draft.stok);
      if (draft.stok.trim() === '' || !Number.isInteger(stok) || stok < 0) {
        toast.error('Stok harus berupa bilangan bulat 0 atau lebih.');
        return;
      }
      if (stok === row.stok) return;
      await submitPayload(row, { stok });
      return;
    }

    const modal = Number(draft.modal);
    const jual = Number(draft.jual);
    const stok = Number(draft.stok);
    if (draft.modal.trim() === '' || !Number.isFinite(modal) || modal < 0) {
      toast.error('Harga modal harus berupa angka 0 atau lebih.');
      return;
    }
    if (draft.jual.trim() === '' || !Number.isFinite(jual) || jual <= 0) {
      toast.error('Harga jual harus berupa angka lebih dari 0.');
      return;
    }
    if (!canUpdateStok) {
      // Tidak mungkin terjadi untuk admin, tetapi jaga-jaga.
      return;
    }
    if (draft.stok.trim() === '' || !Number.isInteger(stok) || stok < 0) {
      toast.error('Stok harus berupa bilangan bulat 0 atau lebih.');
      return;
    }

    const payload: VarianPayload = {};
    if (modal !== toNumber(row.harga_modal)) payload.harga_modal = modal;
    if (jual !== toNumber(row.harga_jual)) payload.harga_jual = jual;
    if (stok !== row.stok) payload.stok = stok;
    if (Object.keys(payload).length === 0) return;

    await submitPayload(row, payload);
  };

  const columns = useMemo<DataTableColumn<KatalogItem>[]>(() => {
    const cols: DataTableColumn<KatalogItem>[] = [
      {
        key: 'nama_produk',
        header: 'Produk',
        minWidth: 190,
        value: (row) => row.nama_produk ?? '',
        search: (row) =>
          `${row.nama_produk ?? `Produk #${row.id_produk}`} ${row.nama_porsi} ${row.nama_kategori ?? ''} ${row.kode_porsi ?? ''}`,
        render: (row) => (
          <div className="cell-main">
            <strong>{row.nama_produk ?? `Produk #${row.id_produk}`}</strong>
            <span className="cell-sub">{row.nama_porsi}</span>
          </div>
        ),
      },
    ];

    if (hasViewAll) {
      cols.push({
        key: 'nama_kategori',
        header: 'Kategori',
        value: (row) => row.nama_kategori ?? '',
        filterable: true,
        render: (row) =>
          row.nama_kategori ? <span className="chip-cat">{row.nama_kategori}</span> : <span className="muted">—</span>,
      });
    }

    cols.push({
      key: 'kode_porsi',
      header: 'Porsi',
      value: (row) => row.kode_porsi ?? '',
      filterable: hasViewAll,
      filterLabel: 'Kode Porsi',
      render: (row) => (
        <div className="porsi-cell">
          <PorsiPill kode={row.kode_porsi} />
          <span className="muted cell-id">#{row.id_varian}</span>
        </div>
      ),
    });

    if (hasViewAll) {
      cols.push(
        {
          key: 'harga_modal',
          header: 'Harga Modal',
          align: 'right',
          minWidth: 118,
          render: (row) => {
            if (!canUpdatePrice) {
              return <span className="money">{formatRupiah(row.harga_modal)}</span>;
            }
            const draft = draftFor(row);
            return (
              <div className="input-rupiah">
                <span>Rp</span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  inputMode="decimal"
                  value={draft.modal}
                  disabled={savingId === row.id_varian}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) => updateDraft(row, { modal: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void handleSave(row);
                    }
                  }}
                  aria-label={`Harga modal ${row.nama_produk ?? `varian ${row.id_varian}`}`}
                />
              </div>
            );
          },
        },
        {
          key: 'harga_jual',
          header: 'Harga Jual',
          align: 'right',
          minWidth: 118,
          render: (row) => {
            if (!canUpdatePrice) {
              return <span className="money">{formatRupiah(row.harga_jual)}</span>;
            }
            const draft = draftFor(row);
            return (
              <div className="input-rupiah">
                <span>Rp</span>
                <input
                  type="number"
                  min={1}
                  step={500}
                  inputMode="decimal"
                  value={draft.jual}
                  disabled={savingId === row.id_varian}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) => updateDraft(row, { jual: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void handleSave(row);
                    }
                  }}
                  aria-label={`Harga jual ${row.nama_produk ?? `varian ${row.id_varian}`}`}
                />
              </div>
            );
          },
        },
        {
          key: 'margin',
          header: 'Margin',
          align: 'right',
          minWidth: 118,
          value: (row) => row.margin_keuntungan ?? '',
          render: (row) => {
            if (!canUpdatePrice) {
              return (
                <div className="cell-main align-right">
                  <span className="money">{formatRupiah(row.margin_keuntungan)}</span>
                </div>
              );
            }
            const draft = draftFor(row);
            const jual = Number(draft.jual);
            const modal = Number(draft.modal);
            const valid = draft.jual.trim() !== '' && draft.modal.trim() !== '' && Number.isFinite(jual) && Number.isFinite(modal);
            const margin = valid ? jual - modal : 0;
            const pct = valid && jual > 0 ? (margin / jual) * 100 : 0;
            return (
              <div className="cell-main align-right">
                <span className={`money ${valid ? (margin >= 0 ? 'margin-pos' : 'margin-neg') : ''}`}>
                  {valid ? formatRupiah(margin) : '—'}
                </span>
                {valid && (
                  <span className="cell-sub" title="Persentase margin terhadap harga jual">
                    {pct.toFixed(1)}% margin
                  </span>
                )}
              </div>
            );
          },
        },
      );
    }

    cols.push({
      key: 'stok',
      header: 'Stok',
      align: canUpdateStok ? 'center' : 'right',
      minWidth: 104,
      value: (row) => row.stok,
      render: (row) => {
        if (!canUpdateStok) {
          return (
            <span className={`stok-read${row.stok <= 5 ? ' is-low' : row.stok <= 15 ? ' is-warn' : ''}`}>
              {formatNumber(row.stok)}
            </span>
          );
        }
        const draft = draftFor(row);
        const stokNum = Number(draft.stok);
        const low = draft.stok.trim() !== '' && Number.isFinite(stokNum) && stokNum <= 5;
        return (
          <input
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            className={`input-stok${low ? ' is-low' : ''}`}
            value={draft.stok}
            disabled={savingId === row.id_varian}
            onFocus={(event) => event.target.select()}
            onChange={(event) => updateDraft(row, { stok: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void handleSave(row);
              }
            }}
            aria-label={`Stok ${row.nama_produk ?? `varian ${row.id_varian}`}`}
          />
        );
      },
    });

    if (showSave) {
      cols.push({
        key: 'aksi',
        header: 'Aksi',
        align: 'right',
        minWidth: canUpdatePrice ? 138 : 118,
        render: (row) => {
          const dirty = isDirty(row);
          const busy = savingId === row.id_varian;
          return (
            <div className="row-actions">
              {dirty && (
                <button
                  type="button"
                  className="icon-btn icon-btn-soft"
                  onClick={() => resetDraft(row)}
                  disabled={busy}
                  title="Batalkan perubahan"
                  aria-label={`Batalkan perubahan varian #${row.id_varian}`}
                >
                  <RotateCcw size={15} />
                </button>
              )}
              <button
                type="button"
                className={`btn btn-sm ${dirty ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => void handleSave(row)}
                disabled={!dirty || (savingId !== null && !busy)}
                title={dirty ? 'Simpan perubahan' : 'Belum ada perubahan'}
              >
                {busy ? <Spinner size={15} /> : <Save size={15} aria-hidden="true" />}
                Simpan
              </button>
            </div>
          );
        },
      });
    }

    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasViewAll, canUpdatePrice, canUpdateStok, showSave, drafts, savingId]);

  return (
    <div className="page">
      <PageHeader
        actions={
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleReload} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : undefined} aria-hidden="true" />
            Muat Ulang
          </button>
        }
      />

      {!showSave && (
        <div className="info-banner">
          <Lock size={16} aria-hidden="true" />
          <span>Mode baca saja — role Kasir hanya dapat melihat katalog, harga, dan stok.</span>
        </div>
      )}
      {can('update_stok') && !canUpdatePrice && (
        <div className="info-banner">
          <Info size={16} aria-hidden="true" />
          <span>
            Role Baker hanya dapat memperbarui stok. Harga modal, harga jual, dan margin dikelola
            oleh Administrator.
          </span>
        </div>
      )}

      <section className="card card-table">
        {loading && rows.length === 0 ? (
          <LoadingBlock label="Memuat katalog varian..." />
        ) : error && rows.length === 0 ? (
          <ErrorBlock message={error} onRetry={handleReload} />
        ) : (
          <DataTable<KatalogItem>
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id_varian}
            searchPlaceholder="Cari nama produk, porsi, atau kategori..."
            emptyMessage="Tidak ada varian yang cocok dengan pencarian atau filter."
            initialPageSize={10}
          />
        )}
      </section>
    </div>
  );
}
