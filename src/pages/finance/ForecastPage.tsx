import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2 } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { db } from '../../db/database';
import type { ForecastManualItem, UserRole } from '../../db/types';
import { currentMonthISO, exportToCsv, formatIDR } from '../../utils/format';
import { Drawer } from '../../components/ui/Drawer';
import { StatusBadge } from '../../components/ui/StatusBadge';

function getMonthHorizon(count = 4): Array<{ key: string; label: string }> {
  const base = new Date();
  base.setDate(1);
  const res: Array<{ key: string; label: string }> = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' }).format(d);
    res.push({ key, label });
  }
  return res;
}

export function ForecastPage({ activeRole }: { activeRole: UserRole }) {
  const canEdit = canPerform(activeRole, 'FINANCE_LEDGER');
  const receivables = useLiveQuery(() => db.receivables.toArray(), [], []);
  const payables = useLiveQuery(() => db.payables.toArray(), [], []);
  const cashRequests = useLiveQuery(() => db.cashRequests.toArray(), [], []);
  const spks = useLiveQuery(() => db.spkKebun.toArray(), [], []);
  const manualItems = useLiveQuery(() => db.forecastManual.toArray(), [], []);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [monthKey, setMonthKey] = useState(currentMonthISO());
  const [label, setLabel] = useState('');
  const [direction, setDirection] = useState<ForecastManualItem['direction']>('MASUK');
  const [amount, setAmount] = useState('0');

  const months = getMonthHorizon(4);
  const firstMonthKey = months[0].key;

  let runningNet = 0;
  const rows = months.map((m, idx) => {
    const arIn = receivables
      .filter((r) => r.status !== 'LUNAS' && (r.dueDate.slice(0, 7) === m.key || (idx === 0 && r.dueDate.slice(0, 7) < firstMonthKey)))
      .reduce((acc, r) => acc + Math.max(0, r.amount - r.paidAmount), 0);

    // Progres sisa SPK aktif didistribusikan rata ke bulan berjalan & bulan depan
    const spkIn =
      idx <= 1
        ? spks
            .filter((s) => s.status === 'AKTIF')
            .reduce((acc, s) => {
              const remainRatio = Math.max(0, 1 - s.realizedHa / Math.max(1, s.targetHa));
              return acc + Math.round((s.contractValue * remainRatio) / 2);
            }, 0)
        : 0;

    const apOut = payables
      .filter((p) => p.status !== 'LUNAS' && (p.dueDate.slice(0, 7) === m.key || (idx === 0 && p.dueDate.slice(0, 7) < firstMonthKey)))
      .reduce((acc, p) => acc + Math.max(0, p.amount - p.paidAmount), 0);

    const crOut = cashRequests
      .filter(
        (c) =>
          (c.status === 'PENDING' || c.status === 'DISETUJUI') &&
          (c.date.slice(0, 7) === m.key || (idx === 0 && c.date.slice(0, 7) < firstMonthKey))
      )
      .reduce((acc, c) => acc + c.amount, 0);

    const manIn = manualItems
      .filter((it) => it.monthKey === m.key && it.direction === 'MASUK')
      .reduce((acc, it) => acc + it.amount, 0);
    const manOut = manualItems
      .filter((it) => it.monthKey === m.key && it.direction === 'KELUAR')
      .reduce((acc, it) => acc + it.amount, 0);

    const totalIn = arIn + spkIn + manIn;
    const totalOut = apOut + crOut + manOut;
    const net = totalIn - totalOut;
    runningNet += net;

    return {
      monthKey: m.key,
      bulan: m.label,
      arIn,
      spkIn,
      manIn,
      apOut,
      crOut,
      manOut,
      kasMasuk: totalIn,
      kasKeluar: totalOut,
      netBulan: net,
      kumulatif: runningNet,
    };
  });

  const handleAddManual = async (e: FormEvent) => {
    e.preventDefault();
    await db.forecastManual.add({
      monthKey,
      label: label.trim(),
      direction,
      amount: Math.max(1, Number(amount) || 0),
    });
    setDrawerOpen(false);
    setLabel('');
    setAmount('0');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 glass-panel rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-ink">
            Proyeksi Arus Kas 4 Bulan (Live dari Piutang, SPK, Hutang &amp; Cash Request)
          </h2>
          <p className="mt-0.5 text-xs text-ink-2">
            Tambahkan komponen proyeksi manual (mis. estimasi gaji, cicilan leasing unit) untuk skenario lengkap.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                'forecast-arus-kas',
                ['Bulan', 'Piutang Masuk', 'Estimasi SPK', 'Manual Masuk', 'Hutang Keluar', 'Cash Request', 'Manual Keluar', 'Net Bulan', 'Kumulatif'],
                rows.map((r) => [
                  r.bulan,
                  r.arIn,
                  r.spkIn,
                  r.manIn,
                  r.apOut,
                  r.crOut,
                  r.manOut,
                  r.netBulan,
                  r.kumulatif,
                ])
              )
            }
            className="h-9 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-subtle"
          >
            Export CSV
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-[#121417] hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Komponen Proyeksi</span>
            </button>
          )}
        </div>
      </div>

      {/* Chart */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 10, right: 16, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--tl-border)" vertical={false} />
              <XAxis dataKey="bulan" tick={{ fill: 'var(--tl-ink-3)', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v: number) => `${Math.round(v / 1_000_000)}jt`}
                tick={{ fill: 'var(--tl-ink-3)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(245, 158, 11, 0.10)' }}
                formatter={(val: number, name: string) => [formatIDR(val), name]}
                contentStyle={{
                  backgroundColor: 'var(--tl-glass-strong)',
                  borderColor: 'var(--tl-glass-border)',
                  borderRadius: '12px',
                  color: 'var(--tl-ink)',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="kasMasuk" name="Proyeksi Kas Masuk" fill="#10B981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="kasKeluar" name="Proyeksi Kas Keluar" fill="#F43F5E" radius={[6, 6, 0, 0]} />
              <Line
                type="monotone"
                dataKey="kumulatif"
                name="Saldo Net Kumulatif"
                stroke="#F59E0B"
                strokeWidth={2.5}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly breakdown table */}
      <div className="overflow-hidden glass-panel rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                <th className="px-4 py-3">Periode</th>
                <th className="px-4 py-3 text-right">Tagihan AR + SPK</th>
                <th className="px-4 py-3 text-right">Hutang AP + CR</th>
                <th className="px-4 py-3 text-right">Manual (+/-)</th>
                <th className="px-4 py-3 text-right">Net Bulan</th>
                <th className="px-4 py-3 text-right">Kumulatif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.monthKey} className="hover:bg-subtle/40">
                  <td className="px-4 py-3 font-semibold text-ink">{r.bulan}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{formatIDR(r.arIn + r.spkIn)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-rose-600 dark:text-rose-400 tabular-nums">
                    -{formatIDR(r.apOut + r.crOut)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-ink-2 tabular-nums">
                    {formatIDR(r.manIn - r.manOut)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                      r.netBulan >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatIDR(r.netBulan)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-ink tabular-nums">
                    {formatIDR(r.kumulatif)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual forecast components */}
      <div className="glass-panel rounded-2xl p-4">
        <h3 className="text-sm font-semibold text-ink">Komponen Proyeksi Tambahan</h3>
        <div className="mt-3 divide-y divide-line">
          {manualItems.length === 0 ? (
            <div className="py-4 text-xs text-ink-2">Belum ada komponen manual.</div>
          ) : (
            manualItems.map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-ink-2">{it.monthKey}</span>
                  <StatusBadge status={it.direction} />
                  <span className="font-medium text-ink">{it.label}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-semibold tabular-nums">
                    {formatIDR(it.amount)}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => it.id && db.forecastManual.delete(it.id)}
                      aria-label={`Hapus ${it.label}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-line text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Tambah Komponen Proyeksi Forecast"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="h-9 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink-2"
            >
              Batal
            </button>
            <button
              type="submit"
              form="fc-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Komponen
            </button>
          </div>
        }
      >
        <form id="fc-form" onSubmit={handleAddManual} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Bulan</label>
              <select
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {months.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label} ({m.key})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Arus</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as ForecastManualItem['direction'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="MASUK">Kas Masuk (+)</option>
                <option value="KELUAR">Kas Keluar (-)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Komponen *</label>
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              aria-label="Nama komponen proyeksi"
              placeholder="Contoh: Cicilan Leasing Excavator / Gaji Karyawan"
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nominal (Rp) *</label>
            <input
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
