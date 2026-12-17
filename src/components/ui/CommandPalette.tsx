import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Package, Search, Truck, X } from 'lucide-react';
import { NAV_ITEMS, type PageId } from '../../config/navigation';
import { db } from '../../db/database';
import type { UserRole } from '../../db/types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (id: PageId) => void;
  activeRole: UserRole;
}

export function CommandPalette({ open, onClose, onNavigate, activeRole }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const units = useLiveQuery(() => db.units.toArray(), [], []);
  const parts = useLiveQuery(() => db.parts.toArray(), [], []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();
  const matchedNav = NAV_ITEMS.filter(
    (n) =>
      n.roles.includes(activeRole) &&
      (!q ||
        n.label.toLowerCase().includes(q) ||
        n.subtitle.toLowerCase().includes(q) ||
        n.group.toLowerCase().includes(q))
  ).slice(0, 8);

  const matchedUnits = q
    ? units
        .filter(
          (u) =>
            u.code.toLowerCase().includes(q) ||
            u.name.toLowerCase().includes(q) ||
            u.siteLocation.toLowerCase().includes(q)
        )
        .slice(0, 4)
    : [];

  const matchedParts = q
    ? parts
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.partNumber.toLowerCase().includes(q)
        )
        .slice(0, 4)
    : [];

  const go = (id: PageId) => {
    onNavigate(id);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16"
          role="dialog"
          aria-modal="true"
          aria-label="Pencarian cepat modul dan data"
        >
          <motion.button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: 'spring', stiffness: 450, damping: 32 }}
            className="glass-strong relative z-10 w-full max-w-xl overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-ink-3" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Cari modul, unit, atau part number"
                placeholder="Loncat ke modul, cari unit (EX-01), atau part number..."
                className="w-full rounded-md bg-transparent px-1 py-0.5 text-sm text-ink placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-accent"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pencarian cepat"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-subtle hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-96 space-y-3 overflow-y-auto p-3">
              {matchedNav.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-xs font-semibold text-ink-3">
                    Modul ERP
                  </div>
                  <div className="space-y-0.5">
                    {matchedNav.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => go(item.id)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-subtle"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <Icon className="h-4 w-4 shrink-0 text-accent" />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-ink">
                                {item.label}
                              </div>
                              <div className="truncate text-xs text-ink-3">{item.subtitle}</div>
                            </div>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-3" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchedUnits.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-xs font-semibold text-ink-3">
                    Unit Armada
                  </div>
                  {matchedUnits.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => go('hm-recap')}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-subtle"
                    >
                      <div className="flex items-center gap-3">
                        <Truck className="h-4 w-4 text-amber-500" />
                        <div>
                          <div className="text-sm font-medium text-ink">
                            <span className="font-mono">{u.code}</span> — {u.name}
                          </div>
                          <div className="text-xs text-ink-3">
                            {u.siteLocation} · HM {u.currentHM}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-accent-ink">Rekap HM</span>
                    </button>
                  ))}
                </div>
              )}

              {matchedParts.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-xs font-semibold text-ink-3">
                    Sparepart
                  </div>
                  {matchedParts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => go('parts')}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-subtle"
                    >
                      <div className="flex items-center gap-3">
                        <Package className="h-4 w-4 text-accent" />
                        <div>
                          <div className="text-sm font-medium text-ink">{p.name}</div>
                          <div className="font-mono text-xs text-ink-3">
                            {p.partNumber} · Stok {p.stockNew} {p.unitMeasure}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-accent-ink">Data Part</span>
                    </button>
                  ))}
                </div>
              )}

              {matchedNav.length === 0 && matchedUnits.length === 0 && matchedParts.length === 0 && (
                <div className="py-8 text-center text-xs text-ink-3">
                  Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;.
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
