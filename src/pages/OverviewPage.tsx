import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, CalendarClock, Cpu } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { db } from '../db/database';
import type { UserRole } from '../db/types';
import type { PageId } from '../config/navigation';
import { formatDateID, formatIDR, formatNumber } from '../utils/format';
import { StatusBadge } from '../components/ui/StatusBadge';

const ROLE_SUBTITLE: Record<UserRole, string> = {
  Owner: 'Ringkasan lintas divisi: gudang, armada workshop, keuangan & SDM',
  Gudang: 'Antrean permintaan part Workshop, penerimaan PO & pemantauan stok kritis',
  Workshop: 'Kesiapan unit armada, jadwal PM, job pending & catatan Hour Meter',
  Finance: 'Persetujuan PO & Cash Request, kontrol piutang/hutang & proyeksi kas',
  HRD: 'Direktori karyawan aktif/resign, persetujuan cuti & rekap absensi',
};

export function OverviewPage({
  onNavigate,
  activeRole,
}: {
  onNavigate: (id: PageId) => void;
  activeRole: UserRole;
}) {
  const units = useLiveQuery(() => db.units.orderBy('code').toArray(), [], []);
  const parts = useLiveQuery(() => db.parts.toArray(), [], []);
  const partRequests = useLiveQuery(() => db.partRequests.toArray(), [], []);
  const purchaseOrders = useLiveQuery(() => db.purchaseOrders.toArray(), [], []);
  const schedules = useLiveQuery(() => db.serviceSchedules.toArray(), [], []);
  const pendingJobs = useLiveQuery(() => db.pendingJobs.toArray(), [], []);
  const receivables = useLiveQuery(() => db.receivables.toArray(), [], []);
  const payables = useLiveQuery(() => db.payables.toArray(), [], []);
  const cashRequests = useLiveQuery(() => db.cashRequests.toArray(), [], []);
  const employees = useLiveQuery(() => db.employees.toArray(), [], []);
  const leaves = useLiveQuery(() => db.leaveRequests.toArray(), [], []);
  const attendance = useLiveQuery(() => db.attendanceRecords.toArray(), [], []);
  const movements = useLiveQuery(() => db.stockMovements.orderBy('date').reverse().limit(5).toArray(), [], []);
  const hmLogs = useLiveQuery(() => db.hmRecaps.orderBy('date').reverse().limit(5).toArray(), [], []);

  const totalInventoryValue = parts.reduce((acc, p) => acc + p.stockNew * p.price, 0);
  const lowStockParts = parts.filter((p) => p.stockNew <= p.minStock);
  const pendingPartReqs = partRequests.filter((r) => r.status === 'PENDING');
  const approvedPosToReceive = purchaseOrders.filter((p) => p.status === 'DISETUJUI');
  const submittedPosToApprove = purchaseOrders.filter((p) => p.status === 'DIAJUKAN');

  const unitMap = new Map(units.map((u) => [u.id, u]));
  const scheduleByUnit = new Map(schedules.map((s) => [s.unitId, s]));

  const serviceAlerts = schedules
    .map((s) => {
      const unit = unitMap.get(s.unitId);
      const currentHM = unit?.currentHM ?? 0;
      const remaining = s.nextServiceHM - currentHM;
      return { ...s, currentHM, remaining };
    })
    .filter((s) => s.remaining <= 50)
    .sort((a, b) => a.remaining - b.remaining);

  const activePendingJobs = pendingJobs.filter((j) => j.status !== 'SELESAI');
  const pendingCr = cashRequests.filter((c) => c.status === 'PENDING');
  const pendingLeaves = leaves.filter((l) => l.status === 'PENDING');

  const outstandingAR = receivables.reduce((acc, r) => acc + Math.max(0, r.amount - r.paidAmount), 0);
  const outstandingAP = payables.reduce((acc, p) => acc + Math.max(0, p.amount - p.paidAmount), 0);
  const activeEmployees = employees.filter((e) => e.status === 'AKTIF').length;

  const hmByUnitData = units.map((u) => ({
    unit: u.code,
    hmAktual: u.currentHM,
  }));

  const kpiCards: Array<{
    title: string;
    value: string;
    sub: string;
    tone: string;
    target: PageId;
  }> =
    activeRole === 'Gudang'
      ? [
          {
            title: 'Permintaan Part Workshop',
            value: `${pendingPartReqs.length} Antrean`,
            sub: 'Menunggu approval & keluar stok',
            tone: pendingPartReqs.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
            target: 'part-requests',
          },
          {
            title: 'Stok Part Kritis',
            value: `${lowStockParts.length} Item`,
            sub: `Dari ${parts.length} master part aktif`,
            tone: lowStockParts.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
            target: 'stock-inventory',
          },
          {
            title: 'PO Siap Diterima Gudang',
            value: `${approvedPosToReceive.length} PO`,
            sub: 'Sudah disetujui Finance',
            tone: 'text-accent-ink',
            target: 'purchase-orders',
          },
          {
            title: 'Total Nilai Stok Baru',
            value: formatIDR(totalInventoryValue),
            sub: 'Valuasi gudang saat ini',
            tone: 'text-ink-2',
            target: 'parts',
          },
        ]
      : activeRole === 'Workshop'
      ? [
          {
            title: 'Kesiapan Unit Armada',
            value: `${units.filter((u) => u.status === 'OPERASI').length}/${units.length} Operasi`,
            sub: `${units.filter((u) => u.status === 'PERBAIKAN').length} unit sedang perbaikan`,
            tone: 'text-ink-2',
            target: 'units',
          },
          {
            title: 'Jadwal Servis PM',
            value: `${serviceAlerts.length} Unit`,
            sub: 'Overdue atau <= 50 HM lagi',
            tone: serviceAlerts.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
            target: 'service-schedules',
          },
          {
            title: 'Antrean Job Pending',
            value: `${activePendingJobs.length} Job`,
            sub: 'Perlu penyelesaian mekanik',
            tone: activePendingJobs.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
            target: 'pending-jobs',
          },
          {
            title: 'Status Permintaan Part',
            value: `${pendingPartReqs.length} Menunggu`,
            sub: 'Menunggu pengeluaran Gudang',
            tone: 'text-accent-ink',
            target: 'part-requests',
          },
        ]
      : activeRole === 'Finance'
      ? [
          {
            title: 'Posisi Bersih AR − AP',
            value: formatIDR(outstandingAR - outstandingAP),
            sub: `AR ${formatIDR(outstandingAR)} · AP ${formatIDR(outstandingAP)}`,
            tone: 'text-ink-2',
            target: 'forecast',
          },
          {
            title: 'PO Menunggu Approval',
            value: `${submittedPosToApprove.length} PO`,
            sub: 'Menunggu persetujuan Finance',
            tone: submittedPosToApprove.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
            target: 'purchase-orders',
          },
          {
            title: 'Cash Request Pending',
            value: `${pendingCr.length} Pengajuan`,
            sub: formatIDR(pendingCr.reduce((acc, c) => acc + c.amount, 0)),
            tone: pendingCr.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
            target: 'cash-requests',
          },
          {
            title: 'Sisa Kewajiban Hutang',
            value: formatIDR(outstandingAP),
            sub: `${payables.filter((p) => p.status !== 'LUNAS').length} tagihan vendor aktif`,
            tone: 'text-rose-600 dark:text-rose-400',
            target: 'payables',
          },
        ]
      : activeRole === 'HRD'
      ? [
          {
            title: 'Karyawan Aktif',
            value: `${activeEmployees} Orang`,
            sub: `${employees.filter((e) => e.status === 'RESIGN').length} riwayat resign`,
            tone: 'text-emerald-600 dark:text-emerald-400',
            target: 'employees',
          },
          {
            title: 'Pengajuan Cuti Pending',
            value: `${pendingLeaves.length} Pengajuan`,
            sub: 'Menunggu approval HRD',
            tone: pendingLeaves.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
            target: 'leaves',
          },
          {
            title: 'Catatan Ijin / Sakit / Alpa',
            value: `${attendance.length} Catatan`,
            sub: `${attendance.filter((a) => a.status === 'ALPA').length} alpa tercatat`,
            tone: 'text-ink-2',
            target: 'attendance',
          },
          {
            title: 'Cash Request SDM',
            value: `${pendingCr.length} Pending`,
            sub: 'Pantau pengajuan dana divisi',
            tone: 'text-ink-2',
            target: 'cash-requests',
          },
        ]
      : [
          {
            title: 'Nilai Stok Sparepart',
            value: formatIDR(totalInventoryValue),
            sub:
              lowStockParts.length > 0
                ? `${lowStockParts.length} dari ${parts.length} item stok kritis`
                : `Seluruh ${parts.length} part aman`,
            tone: lowStockParts.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
            target: 'stock-inventory',
          },
          {
            title: 'Kesiapan Armada',
            value: `${units.filter((u) => u.status === 'OPERASI').length}/${units.length} Operasi`,
            sub:
              serviceAlerts.length > 0
                ? `${serviceAlerts.length} unit mendekati/overdue PM`
                : 'Semua jadwal PM aman',
            tone: serviceAlerts.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
            target: 'service-schedules',
          },
          {
            title: 'Posisi Bersih AR − AP',
            value: formatIDR(outstandingAR - outstandingAP),
            sub: `AR ${formatIDR(outstandingAR)} · AP ${formatIDR(outstandingAP)}`,
            tone: 'text-ink-2',
            target: 'forecast',
          },
          {
            title: 'Persetujuan & Antrean',
            value: `${pendingPartReqs.length + pendingCr.length + pendingLeaves.length} Item`,
            sub: `${pendingPartReqs.length} Part · ${pendingCr.length} CR · ${pendingLeaves.length} Cuti`,
            tone: 'text-accent-ink',
            target: 'part-requests',
          },
        ];

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activeRole}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="space-y-5"
      >
        {/* Actor Context Strip */}
        <div className="glass-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
          <div>
            <span className="font-semibold text-accent-ink">Workspace {activeRole}</span>
            <span className="mx-2 text-ink-3">·</span>
            <span className="text-ink-2">{ROLE_SUBTITLE[activeRole]}</span>
          </div>
          <span className="hidden font-mono text-[11px] text-ink-3 lg:inline">
            Geser pill Role di atas untuk ganti sudut pandang aktor
          </span>
          <span className="font-mono text-[11px] text-ink-3 lg:hidden">
            Ganti Role melalui tombol Menu di kiri atas
          </span>
        </div>

        {/* Role-Adaptive Stat Strip */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((card) => (
            <motion.button
              key={card.title}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 450, damping: 30 }}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="glass-panel rounded-2xl p-4 text-left transition-colors hover:border-accent/60"
            >
              <div className="text-xs font-medium text-ink-3">{card.title}</div>
              <div className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-ink tabular-nums">
                {card.value}
              </div>
              <div className={`mt-2 truncate text-xs font-medium ${card.tone}`}>{card.sub}</div>
            </motion.button>
          ))}
        </div>

        {/* Signature Glass Bento: Fleet Telemetry & PM Health */}
        <section className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-semibold text-ink">
                Telemetri Armada &amp; Kesehatan Servis PM
              </h2>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('units')}
                className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-2 hover:text-ink md:min-h-0"
              >
                <span>Master Unit</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('service-schedules')}
                className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-accent-ink hover:underline md:min-h-0"
              >
                <span>Kelola Jadwal Servis</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {units.map((u) => {
              const sch = u.id ? scheduleByUnit.get(u.id) : undefined;
              const remaining = sch ? sch.nextServiceHM - u.currentHM : null;
              const pct = sch
                ? Math.min(
                    100,
                    Math.max(
                      8,
                      Math.round(((u.currentHM - sch.lastServiceHM) / Math.max(1, sch.intervalHM)) * 100)
                    )
                  )
                : 0;
              const barColor =
                remaining !== null && remaining <= 0
                  ? 'bg-rose-500'
                  : remaining !== null && remaining <= 50
                  ? 'bg-amber-400'
                  : 'bg-amber-500';

              return (
                <motion.button
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.985 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                  key={u.id}
                  type="button"
                  onClick={() => onNavigate('hm-recap')}
                  className="glass-subtle flex flex-col justify-between rounded-xl p-3.5 text-left transition-colors hover:border-accent/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-ink">{u.code}</span>
                        <span className="truncate text-xs font-medium text-ink-2">{u.name}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-ink-3">{u.siteLocation}</div>
                    </div>
                    <StatusBadge status={u.status} />
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                      <span className="font-semibold text-ink">
                        {formatNumber(u.currentHM)} HM
                      </span>
                      <span className="text-ink-3">
                        {sch
                          ? remaining !== null && remaining <= 0
                            ? `Overdue ${Math.abs(remaining)} HM`
                            : `${sch.serviceType} · sisa ${remaining} HM`
                          : 'Belum ada jadwal PM'}
                      </span>
                    </div>
                    {sch && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-500/20">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                          className={`h-full rounded-full ${barColor}`}
                        />
                      </div>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Asymmetric 7:5 Bento: Main HM Chart + Priority Feed */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="glass-panel rounded-2xl p-4 sm:p-5 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">Akumulasi Hour Meter (HM) Armada</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('hm-recap')}
                className="inline-flex min-h-[44px] items-center text-xs font-semibold text-accent-ink hover:underline md:min-h-0"
              >
                Buka Rekap HM
              </button>
            </div>
            <div className="mt-4 h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hmByUnitData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="hmGlassBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FBBF24" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#D97706" stopOpacity={0.65} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--tl-border)" vertical={false} />
                  <XAxis dataKey="unit" tick={{ fill: 'var(--tl-ink-3)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--tl-ink-3)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(245, 158, 11, 0.10)' }}
                    formatter={(value: number) => [`${formatNumber(value)} HM`, 'HM Aktual']}
                    contentStyle={{
                      backgroundColor: 'var(--tl-glass-strong)',
                      borderColor: 'var(--tl-glass-border)',
                      borderRadius: '12px',
                      color: 'var(--tl-ink)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="hmAktual" fill="url(#hmGlassBar)" radius={[8, 8, 0, 0]} maxBarSize={46} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-4 sm:p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">
                  Antrean Prioritas ({activeRole})
                </h2>
              </div>
              <span className="font-mono text-xs text-ink-3">
                {pendingPartReqs.length + lowStockParts.length + serviceAlerts.length} item
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {(activeRole === 'Gudang' || activeRole === 'Owner' || activeRole === 'Workshop') &&
                pendingPartReqs.slice(0, 2).map((req) => (
                  <div
                    key={`preq-${req.id}`}
                    className="glass-subtle flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-ink">{req.unitCode}</span>
                        <StatusBadge status="PENDING" label={`Req ${req.qty} pcs`} />
                      </div>
                      <div className="mt-0.5 truncate text-xs text-ink-2">
                        {req.partName} · oleh {req.requester}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('part-requests')}
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent-ink md:h-8 md:px-2.5"
                    >
                      <span>Proses</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                ))}

              {(activeRole === 'Finance' || activeRole === 'Owner') &&
                pendingCr.slice(0, 2).map((cr) => (
                  <div
                    key={`cr-${cr.id}`}
                    className="glass-subtle flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-ink">{cr.crNumber}</span>
                        <StatusBadge status="PENDING" label={formatIDR(cr.amount)} />
                      </div>
                      <div className="mt-0.5 truncate text-xs text-ink-2">
                        {cr.requester} · {cr.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('cash-requests')}
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent-ink md:h-8 md:px-2.5"
                    >
                      <span>Review</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                ))}

              {(activeRole === 'HRD' || activeRole === 'Owner') &&
                pendingLeaves.slice(0, 2).map((lv) => (
                  <div
                    key={`lv-${lv.id}`}
                    className="glass-subtle flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-ink">{lv.employeeName}</span>
                        <StatusBadge status="PENDING" label={`${lv.days} hari`} />
                      </div>
                      <div className="mt-0.5 truncate text-xs text-ink-2">{lv.reason}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('leaves')}
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent-ink md:h-8 md:px-2.5"
                    >
                      <span>Tinjau</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                ))}

              {serviceAlerts.slice(0, 2).map((s) => (
                <div
                  key={`srv-${s.id}`}
                  className="glass-subtle flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink">{s.unitCode}</span>
                      <StatusBadge
                        status={s.remaining <= 0 ? 'OVERDUE' : 'SEGERA'}
                        label={
                          s.remaining <= 0
                            ? `Overdue ${Math.abs(s.remaining)} HM`
                            : `Sisa ${s.remaining} HM`
                        }
                      />
                    </div>
                    <div className="mt-0.5 truncate text-xs text-ink-2">
                      {s.serviceType} · target {formatNumber(s.nextServiceHM)} HM
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('service-schedules')}
                    className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent-ink md:h-8 md:px-2.5"
                  >
                    <span>Cek</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              ))}

              {lowStockParts.slice(0, 2).map((p) => (
                <div
                  key={`stk-${p.id}`}
                  className="glass-subtle flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink">{p.partNumber}</span>
                      <StatusBadge status="KRITIS" label={`Stok ${p.stockNew}/${p.minStock}`} />
                    </div>
                    <div className="mt-0.5 truncate text-xs text-ink-2">
                      {p.name} ({p.rackLocation})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('purchase-orders')}
                    className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent-ink md:h-8 md:px-2.5"
                  >
                    <span>Buat PO</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Stock Movements & HM Recaps */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="glass-panel rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-sm font-semibold text-ink">Mutasi Gudang Terakhir</h2>
              <button
                type="button"
                onClick={() => onNavigate('stock-movements')}
                className="inline-flex min-h-[44px] items-center text-xs font-semibold text-accent-ink hover:underline md:min-h-0"
              >
                Lihat Semua
              </button>
            </div>
            <div className="mt-2 divide-y divide-line">
              {movements.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink">{m.partName}</div>
                    <div className="mt-0.5 text-ink-3">
                      {formatDateID(m.date)} · {m.unitCode ? `Unit ${m.unitCode}` : m.refNumber}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={m.type} />
                    <span className="font-mono font-semibold text-ink tabular-nums">
                      {m.type === 'IN' ? '+' : '-'}
                      {m.qty}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-sm font-semibold text-ink">Input HM Terbaru</h2>
              <button
                type="button"
                onClick={() => onNavigate('hm-recap')}
                className="inline-flex min-h-[44px] items-center text-xs font-semibold text-accent-ink hover:underline md:min-h-0"
              >
                Lihat Semua
              </button>
            </div>
            <div className="mt-2 divide-y divide-line">
              {hmLogs.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink">
                      <span className="font-mono">{h.unitCode}</span> · {h.operator}
                    </div>
                    <div className="mt-0.5 truncate text-ink-3">
                      {formatDateID(h.date)} · {h.location}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <div className="font-semibold text-ink">{h.hoursWorked} jam</div>
                    <div className="text-[11px] text-ink-3">
                      {h.hmStart} → {h.hmEnd}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
