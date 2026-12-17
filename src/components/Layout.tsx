import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Command, Menu, Moon, RotateCcw, Search, Sun, X } from 'lucide-react';
import { NAV_GROUPS, NAV_ITEMS, ROLES, type PageId } from '../config/navigation';
import type { UserRole } from '../db/types';
import { CommandPalette } from './ui/CommandPalette';
import { useToast } from './ui/Toast';

const GROUP_LABELS: Record<string, string> = {
  RINGKASAN: 'Ringkasan',
  'GUDANG & PROCUREMENT': 'Gudang & Procurement',
  'WORKSHOP & UNIT': 'Workshop & Unit',
  'KEUANGAN, KEBUN & HR': 'Keuangan, Kebun & HR',
};

interface RoleDragPillProps {
  activeRole: UserRole;
  onSelect: (role: UserRole) => void;
  layoutScope: string;
  compact?: boolean;
}

function RoleDragPill({ activeRole, onSelect, layoutScope, compact = false }: RoleDragPillProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; captured: boolean } | null>(null);

  const pickByClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.999, (clientX - rect.left) / Math.max(1, rect.width)));
    const idx = Math.floor(ratio * ROLES.length);
    const next = ROLES[idx];
    if (next && next !== activeRole) {
      onSelect(next);
    }
  };

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label="Pilih role demo (klik atau geser)"
      onPointerDown={(e) => {
        dragRef.current = { startX: e.clientX, captured: false };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current) return;
        if (!dragRef.current.captured && Math.abs(e.clientX - dragRef.current.startX) > 4) {
          dragRef.current.captured = true;
          try {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          } catch {
            // Pointer capture not critical when already moving inside viewport
          }
        }
        if (dragRef.current.captured) {
          pickByClientX(e.clientX);
        }
      }}
      onPointerUp={(e) => {
        if (dragRef.current?.captured) {
          try {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          } catch {
            // Ignore release if not captured
          }
        }
        dragRef.current = null;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      className={`glass-subtle relative inline-flex select-none touch-none items-center rounded-xl p-1 ${
        compact ? 'w-full justify-between' : ''
      }`}
    >
      {ROLES.map((role) => {
        const active = role === activeRole;
        return (
          <button
            key={role}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onSelect(role)}
            className={`relative z-10 cursor-grab active:cursor-grabbing rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              compact ? 'flex-1 text-center' : ''
            } ${active ? 'text-ink font-semibold' : 'text-ink-3 hover:text-ink'}`}
          >
            {active && (
              <motion.span
                layoutId={layoutScope}
                transition={{ type: 'spring', stiffness: 480, damping: 32 }}
                className="glass-strong absolute inset-0 -z-10 rounded-lg"
              />
            )}
            <span>{role}</span>
          </button>
        );
      })}
    </div>
  );
}

interface LayoutProps {
  activePage: PageId;
  onNavigate: (id: PageId) => void;
  activeRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onResetDemo: () => Promise<void>;
  children: ReactNode;
}

export function Layout({
  activePage,
  onNavigate,
  activeRole,
  onRoleChange,
  theme,
  onToggleTheme,
  onResetDemo,
  children,
}: LayoutProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const { pushToast } = useToast();

  const currentItem = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    const mql = window.matchMedia('(min-width: 1024px)');
    const onBpChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    mql.addEventListener('change', onBpChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      mql.removeEventListener('change', onBpChange);
    };
  }, []);

  const handleSelect = (id: PageId) => {
    onNavigate(id);
    setMobileNavOpen(false);
  };

  const handleRoleSelect = (next: UserRole) => {
    if (next === activeRole) return;
    onRoleChange(next);
    pushToast(`Mode role aktif: ${next}`, 'info');
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await onResetDemo();
      pushToast('Data demo dikembalikan ke kondisi awal.');
    } finally {
      setResetting(false);
    }
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(activeRole));

  const renderNavList = (navScope: string) => (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Menu utama">
      {NAV_GROUPS.map((group) => {
        const items = visibleNavItems.filter((item) => item.group === group);
        if (items.length === 0) return null;
        return (
          <div key={group}>
            <div className="mb-1.5 flex items-center justify-between px-2.5 text-xs font-medium text-ink-3">
              <span>{GROUP_LABELS[group] ?? group}</span>
              <span className="font-mono text-[11px] text-ink-3">{items.length}</span>
            </div>
            <div className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activePage;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`group relative flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors ${
                      isActive
                        ? 'font-semibold text-accent-ink'
                        : 'font-medium text-ink-2 hover:bg-subtle hover:text-ink'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={navScope}
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 -z-10 rounded-xl bg-accent-soft ring-1 ring-inset ring-accent/25"
                      />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        isActive ? 'text-accent-ink' : 'text-ink-3 group-hover:text-ink'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh text-ink">
      {/* Desktop Floating Glass Sidebar */}
      <aside className="glass-panel hidden w-64 shrink-0 flex-col lg:sticky lg:top-3 lg:my-3 lg:ml-3 lg:flex lg:h-[calc(100dvh-1.5rem)] lg:rounded-2xl">
        <div className="flex h-15 items-center gap-2.5 border-b border-line px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-[#121417]">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 17h16M6 13h12l-2-6H8l-2 6Zm2 4v2m8-2v2"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-ink">Trackline ERP</div>
            <div className="truncate font-mono text-[11px] text-ink-3">
              Fleet &amp; Workshop Ops
            </div>
          </div>
        </div>

        {renderNavList('desktop-nav-pill')}

        <div className="border-t border-line p-3">
          <div className="glass-subtle rounded-xl px-3 py-2 text-[11px] text-ink-2">
            <div className="font-semibold text-ink">Akses: {activeRole}</div>
            <div className="mt-0.5 text-ink-3">{visibleNavItems.length} modul tersedia</div>
          </div>
        </div>
      </aside>

      {/* Mobile Glass Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            key="mobile-nav-drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigasi"
          >
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Tutup latar menu"
              className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="glass-strong relative z-10 flex h-full w-76 max-w-[88vw] flex-col border-y-0 border-l-0"
            >
              <div className="flex h-14 items-center justify-between border-b border-line px-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-[#121417]">
                    <span className="font-mono text-xs font-bold">TL</span>
                  </div>
                  <span className="text-sm font-bold text-ink">Trackline ERP</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Tutup menu"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-2 hover:bg-subtle hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="border-b border-line px-3 py-2.5">
                <div className="mb-1.5 text-[11px] font-medium text-ink-3">
                  Geser / pilih role demo
                </div>
                <RoleDragPill
                  activeRole={activeRole}
                  onSelect={handleRoleSelect}
                  layoutScope="mobile-role-pill"
                  compact
                />
              </div>
              {renderNavList('mobile-nav-pill')}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-panel sticky top-3 z-30 mx-3 mt-3 flex h-14 items-center justify-between gap-2 rounded-2xl px-3 sm:px-5 lg:mx-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu navigasi"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-subtle lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-sm font-bold tracking-tight text-ink sm:text-base">
              {currentItem.label}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Buka pencarian cepat"
              className="glass-subtle inline-flex h-11 items-center gap-2 rounded-xl px-3 text-xs font-medium text-ink-2 transition-colors hover:text-ink md:h-9"
            >
              <Search className="h-3.5 w-3.5 text-ink-3" />
              <span className="hidden xl:inline">Cari modul</span>
              <kbd className="hidden items-center gap-0.5 rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-3 xl:inline-flex">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.92, rotate: 12 }}
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={theme === 'dark' ? 'Switch ke Frosted Light' : 'Switch ke Slate Glass Dark'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink-2 transition-colors hover:bg-subtle hover:text-ink md:h-9 md:w-9"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </motion.button>

            <div className="hidden md:block">
              <RoleDragPill
                activeRole={activeRole}
                onSelect={handleRoleSelect}
                layoutScope="desktop-role-pill"
              />
            </div>

            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleReset}
              disabled={resetting}
              title="Reset semua data ke kondisi demo awal"
              className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-ink-2 transition-colors hover:bg-subtle hover:text-ink disabled:opacity-50 md:h-9 md:min-w-0 md:px-3"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Reset Demo</span>
            </motion.button>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-3 py-4 sm:px-4 lg:px-6 lg:py-5">
          <div className="mx-auto max-w-7xl space-y-5">{children}</div>
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigate={handleSelect}
        activeRole={activeRole}
      />
    </div>
  );
}
