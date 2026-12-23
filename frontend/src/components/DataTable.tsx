import { useMemo, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Filter, RotateCcw, Search, X } from 'lucide-react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T, index: number) => ReactNode;
  /** Nilai mentah untuk pencarian & opsi filter (default: row[key]). */
  value?: (row: T) => string | number | null | undefined;
  /** Teks tambahan untuk pencarian bila `value` dipakai sebagai kunci filter. */
  search?: (row: T) => string | number | null | undefined;
  filterable?: boolean;
  filterLabel?: string;
  filterOptions?: string[];
  /** Label tampilan untuk opsi filter (nilai mentah tetap dipakai untuk pencocokan). */
  filterLabels?: Record<string, string>;
  align?: 'left' | 'right' | 'center';
  width?: string;
  minWidth?: number;
  className?: string;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  searchPlaceholder?: string;
  emptyMessage?: string;
  initialPageSize?: number;
  toolbarExtra?: ReactNode;
  dense?: boolean;
}

function rawValue<T>(col: DataTableColumn<T>, row: T): string {
  const val = col.value ? col.value(row) : (row as Record<string, unknown>)[col.key];
  if (val === null || val === undefined) return '';
  return String(val);
}

type PageToken = number | 'gap-left' | 'gap-right';

/** Nomor halaman dengan elipsis, mis. 1 … 4 5 6 … 12 */
export function buildPageTokens(current: number, total: number): PageToken[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const tokens: PageToken[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) tokens.push('gap-left');
  for (let p = start; p <= end; p += 1) tokens.push(p);
  if (end < total - 1) tokens.push('gap-right');
  tokens.push(total);
  return tokens;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  searchPlaceholder = 'Cari data...',
  emptyMessage = 'Tidak ada data yang cocok dengan pencarian atau filter.',
  initialPageSize = 10,
  toolbarExtra,
  dense = false,
}: DataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [page, setPage] = useState(1);

  const filterCols = useMemo(() => columns.filter((col) => col.filterable), [columns]);

  const filterOptions = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const col of filterCols) {
      if (col.filterOptions) {
        map[col.key] = col.filterOptions;
        continue;
      }
      const set = new Set<string>();
      for (const row of rows) {
        const val = rawValue(col, row).trim();
        if (val) set.add(val);
      }
      map[col.key] = Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
    }
    return map;
  }, [filterCols, rows]);

  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const activeFilters = Object.entries(filters).filter(([, v]) => v !== '');

    return rows.filter((row) => {
      for (const [key, wanted] of activeFilters) {
        const col = columns.find((c) => c.key === key);
        if (!col) continue;
        if (rawValue(col, row).trim() !== wanted) return false;
      }
      if (tokens.length === 0) return true;
      const haystack = columns
        .map((col) => {
          const val = col.search ? col.search(row) : col.value ? col.value(row) : (row as Record<string, unknown>)[col.key];
          return val === null || val === undefined ? '' : String(val);
        })
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }, [rows, columns, query, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pageRows = filtered.slice(startIndex, startIndex + pageSize);
  const activeFilterCount = Object.values(filters).filter((v) => v !== '').length;
  const hasActiveFilter = activeFilterCount > 0 || query.trim() !== '';

  const resetAll = () => {
    setQuery('');
    setFilters({});
    setPage(1);
  };

  const tokens = buildPageTokens(safePage, totalPages);
  const colSpan = columns.length;

  return (
    <div className="dt">
      <div className="dt-toolbar">
        <div className="dt-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            aria-label="Cari di tabel"
          />
          {query && (
            <button
              type="button"
              className="dt-search-clear"
              onClick={() => {
                setQuery('');
                setPage(1);
              }}
              aria-label="Hapus pencarian"
            >
              <X size={15} />
            </button>
          )}
        </div>
        {toolbarExtra && <div className="dt-toolbar-extra">{toolbarExtra}</div>}
      </div>

      {filterCols.length > 0 && (
        <div className="dt-filters">
          <span className="dt-filters-label">
            <Filter size={14} aria-hidden="true" />
            Filter
          </span>
          {filterCols.map((col) => (
            <label className="dt-filter" key={col.key}>
              <span>{col.filterLabel ?? col.header}</span>
              <select
                value={filters[col.key] ?? ''}
                onChange={(event) => {
                  const val = event.target.value;
                  setFilters((prev) => ({ ...prev, [col.key]: val }));
                  setPage(1);
                }}
                aria-label={`Filter ${col.filterLabel ?? col.header}`}
              >
                <option value="">Semua</option>
                {(filterOptions[col.key] ?? []).map((opt) => (
                  <option value={opt} key={opt}>
                    {col.filterLabels?.[opt] ?? opt}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {(activeFilterCount > 0 || query.trim() !== '') && (
            <button type="button" className="dt-reset" onClick={resetAll}>
              <RotateCcw size={13} aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      )}

      <div className="dt-scroll">
        <table className={`dt-table${dense ? ' dt-dense' : ''}`}>
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={col.align ? `align-${col.align}` : undefined}
                  style={{ width: col.width, minWidth: col.minWidth }}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr className="dt-empty-row">
                <td colSpan={colSpan}>
                  <div className="dt-empty">
                    <p>{rows.length === 0 ? 'Belum ada data.' : emptyMessage}</p>
                    {hasActiveFilter && rows.length > 0 && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={resetAll}>
                        Bersihkan pencarian &amp; filter
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              pageRows.map((row, index) => (
                <tr key={rowKey(row)}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={[col.align ? `align-${col.align}` : '', col.className ?? '']
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {col.render ? col.render(row, index) : rawValue(col, row) || '—'}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="dt-footer">
        <div className="dt-info">
          {filtered.length === 0
            ? `Menampilkan 0 dari ${rows.length} data`
            : `Menampilkan ${startIndex + 1}–${Math.min(startIndex + pageSize, filtered.length)} dari ${filtered.length} data`}
          {filtered.length !== rows.length && ` (disaring dari ${rows.length} total)`}
        </div>
        <div className="dt-controls">
          <label className="dt-pagesize">
            <span>Baris</span>
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
              aria-label="Jumlah baris per halaman"
            >
              {[5, 10, 25, 50, 100].map((n) => (
                <option value={n} key={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <nav className="dt-pagination" aria-label="Navigasi halaman tabel">
            <button
              type="button"
              className="dt-page-btn"
              onClick={() => setPage(Math.max(1, safePage - 1))}
              disabled={safePage <= 1}
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>
            {tokens.map((token, i) =>
              typeof token === 'number' ? (
                <button
                  type="button"
                  key={token}
                  className={`dt-page-btn${token === safePage ? ' is-active' : ''}`}
                  onClick={() => setPage(token)}
                  aria-current={token === safePage ? 'page' : undefined}
                >
                  {token}
                </button>
              ) : (
                <span key={`${token}-${i}`} className="dt-page-gap" aria-hidden="true">
                  …
                </span>
              ),
            )}
            <button
              type="button"
              className="dt-page-btn"
              onClick={() => setPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage >= totalPages}
              aria-label="Halaman berikutnya"
            >
              <ChevronRight size={16} />
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
}
