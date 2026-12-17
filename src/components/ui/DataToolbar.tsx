import type { ReactNode } from 'react';
import { Download, Plus, Search } from 'lucide-react';

interface DataToolbarProps {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  filters?: ReactNode;
  onExportCsv?: () => void;
  addLabel?: string;
  onAdd?: () => void;
}

export function DataToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Cari data...',
  filters,
  onExportCsv,
  addLabel,
  onAdd,
}: DataToolbarProps) {
  return (
    <div className="glass-panel flex flex-col gap-3 rounded-2xl p-3.5 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            className="h-11 w-full rounded-xl border border-line bg-subtle pr-3 pl-9 text-sm text-ink placeholder:text-ink-3 transition-colors focus-visible:border-accent md:h-9"
          />
        </div>
        {filters}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {onExportCsv && (
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-subtle px-3.5 text-sm font-medium text-ink transition-colors hover:border-line-strong md:h-9"
          >
            <Download className="h-4 w-4 text-ink-2" />
            <span>Export CSV</span>
          </button>
        )}
        {onAdd && addLabel && (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-[#121417] transition-colors hover:bg-accent-hover md:h-9"
          >
            <Plus className="h-4 w-4" />
            <span>{addLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}
