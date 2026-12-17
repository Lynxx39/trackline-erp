import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Layout } from './components/Layout';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ToastProvider } from './components/ui/Toast';
import { NAV_ITEMS, type PageId } from './config/navigation';
import { ensureSeeded, resetDemoData } from './db/seed';
import type { UserRole } from './db/types';
import { OverviewPage } from './pages/OverviewPage';
import { PartsPage } from './pages/warehouse/PartsPage';
import { PartRequestsPage } from './pages/warehouse/PartRequestsPage';
import { PartHistoryPage } from './pages/warehouse/PartHistoryPage';
import { StockMovementsPage } from './pages/warehouse/StockMovementsPage';
import { PurchaseOrdersPage } from './pages/warehouse/PurchaseOrdersPage';
import { PoInvoicesPage } from './pages/warehouse/PoInvoicesPage';
import { StockInventoryPage } from './pages/warehouse/StockInventoryPage';
import { UnitsPage } from './pages/workshop/UnitsPage';
import { HmRecapPage } from './pages/workshop/HmRecapPage';
import { RepairsPage } from './pages/workshop/RepairsPage';
import { DeliveryNotesPage } from './pages/workshop/DeliveryNotesPage';
import { ServiceSchedulesPage } from './pages/workshop/ServiceSchedulesPage';
import { PendingJobsPage } from './pages/workshop/PendingJobsPage';
import { CashRequestsPage } from './pages/finance/CashRequestsPage';
import { SpkKebunPage } from './pages/finance/SpkKebunPage';
import { ShProjectsPage } from './pages/finance/ShProjectsPage';
import { ReceivablesPage } from './pages/finance/ReceivablesPage';
import { PayablesPage } from './pages/finance/PayablesPage';
import { ForecastPage } from './pages/finance/ForecastPage';
import { EmployeesPage } from './pages/hr/EmployeesPage';
import { LeavesPage } from './pages/hr/LeavesPage';
import { AttendancePage } from './pages/hr/AttendancePage';

const VALID_PAGE_IDS = new Set<string>(NAV_ITEMS.map((n) => n.id));

function readPageFromHash(): PageId {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_PAGE_IDS.has(raw) ? (raw as PageId) : 'overview';
}

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem('trackline_tech_v3_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    return 'light';
  }
  return 'light';
}

export function App() {
  const [ready, setReady] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<PageId>(readPageFromHash);
  const [activeRole, setActiveRole] = useState<UserRole>('Owner');
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('trackline_tech_v3_theme', theme);
    } catch {
      // ignore storage quota error
    }
  }, [theme]);

  useEffect(() => {
    ensureSeeded()
      .then(() => setReady(true))
      .catch((err) => {
        setSeedError(err instanceof Error ? err.message : 'Gagal memuat database lokal.');
      });
  }, []);

  useEffect(() => {
    const onHash = () => setActivePage(readPageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const handleNavigate = (id: PageId) => {
    setActivePage(id);
    window.location.hash = `#/${id}`;
  };

  const handleRoleChange = (nextRole: UserRole) => {
    setActiveRole(nextRole);
    const navMeta = NAV_ITEMS.find((n) => n.id === activePage);
    if (navMeta && !navMeta.roles.includes(nextRole)) {
      handleNavigate('overview');
    }
  };

  const handleResetDemo = async () => {
    await resetDemoData();
  };

  if (seedError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
        <div className="glass-panel max-w-md rounded-2xl border-rose-500/30 p-6">
          <h1 className="text-base font-semibold text-rose-600 dark:text-rose-400">
            Gagal Memuat Database Lokal
          </h1>
          <p className="mt-2 text-sm text-ink-2">{seedError}</p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
        <div className="glass-panel rounded-2xl px-5 py-4 text-sm font-medium text-ink-2">
          Menyiapkan database operasional Trackline ERP...
        </div>
      </div>
    );
  }

  const renderPage = () => {
    const currentNav = NAV_ITEMS.find((n) => n.id === activePage);
    if (currentNav && !currentNav.roles.includes(activeRole)) {
      return (
        <div className="glass-panel rounded-2xl p-6 text-center">
          <div className="text-sm font-semibold text-ink">
            Modul &ldquo;{currentNav.label}&rdquo; Tidak Tersedia untuk Role {activeRole}
          </div>
          <p className="mt-1.5 text-xs text-ink-2">
            Hanya dapat diakses oleh role: {currentNav.roles.join(', ')}.
          </p>
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="mt-4 inline-flex h-9 items-center rounded-xl bg-accent px-4 text-xs font-semibold text-[#121417] hover:bg-accent-hover"
          >
            Kembali ke Ringkasan {activeRole}
          </button>
        </div>
      );
    }

    switch (activePage) {
      case 'overview':
        return <OverviewPage onNavigate={handleNavigate} activeRole={activeRole} />;
      case 'parts':
        return <PartsPage activeRole={activeRole} />;
      case 'part-requests':
        return <PartRequestsPage activeRole={activeRole} />;
      case 'part-history':
        return <PartHistoryPage />;
      case 'stock-movements':
        return <StockMovementsPage activeRole={activeRole} />;
      case 'purchase-orders':
        return <PurchaseOrdersPage activeRole={activeRole} />;
      case 'po-invoices':
        return <PoInvoicesPage onNavigate={handleNavigate} />;
      case 'stock-inventory':
        return <StockInventoryPage activeRole={activeRole} />;
      case 'units':
        return <UnitsPage activeRole={activeRole} />;
      case 'hm-recap':
        return <HmRecapPage activeRole={activeRole} />;
      case 'repairs':
        return <RepairsPage activeRole={activeRole} />;
      case 'delivery-notes':
        return <DeliveryNotesPage activeRole={activeRole} />;
      case 'service-schedules':
        return <ServiceSchedulesPage activeRole={activeRole} />;
      case 'pending-jobs':
        return <PendingJobsPage activeRole={activeRole} />;
      case 'cash-requests':
        return <CashRequestsPage activeRole={activeRole} />;
      case 'spk-kebun':
        return <SpkKebunPage activeRole={activeRole} />;
      case 'sh-projects':
        return <ShProjectsPage activeRole={activeRole} />;
      case 'receivables':
        return <ReceivablesPage activeRole={activeRole} />;
      case 'payables':
        return <PayablesPage activeRole={activeRole} />;
      case 'forecast':
        return <ForecastPage activeRole={activeRole} />;
      case 'employees':
        return <EmployeesPage activeRole={activeRole} />;
      case 'leaves':
        return <LeavesPage activeRole={activeRole} />;
      case 'attendance':
        return <AttendancePage activeRole={activeRole} />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <Layout
          activePage={activePage}
          onNavigate={handleNavigate}
          activeRole={activeRole}
          onRoleChange={handleRoleChange}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onResetDemo={handleResetDemo}
        >
          <ErrorBoundary key={activePage}>
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {renderPage()}
              </motion.div>
            </AnimatePresence>
          </ErrorBoundary>
        </Layout>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
