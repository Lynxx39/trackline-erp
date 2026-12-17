import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db, recordHmEntry } from '../../db/database';
import type { UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatNumber, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';

export function HmRecapPage({ activeRole }: { activeRole: UserRole }) {
  const canLog = canPerform(activeRole, 'WORKSHOP_LOG');
  const units = useLiveQuery(() => db.units.orderBy('code').toArray(), [], []);
  const logs = useLiveQuery(() => db.hmRecaps.orderBy('date').reverse().toArray(), [], []);

  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [unitId, setUnitId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [operator, setOperator] = useState('');
  const [hmStart, setHmStart] = useState('0');
  const [hmEnd, setHmEnd] = useState('0');
  const [fuelLiters, setFuelLiters] = useState('120');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const filtered = logs.filter((l) => {
    const matchUnit = unitFilter === 'ALL' || String(l.unitId) === unitFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      l.unitCode.toLowerCase().includes(q) ||
      l.operator.toLowerCase().includes(q) ||
      l.location.toLowerCase().includes(q);
    return matchUnit && matchSearch;
  });

  const totalHours = filtered.reduce((acc, l) => acc + l.hoursWorked, 0);
  const totalFuel = filtered.reduce((acc, l) => acc + l.fuelLiters, 0);

  const openDrawer = () => {
    const first = units[0];
    setUnitId(first?.id ? String(first.id) : '');
    setHmStart(first ? String(first.currentHM) : '0');
    setHmEnd(first ? String(first.currentHM + 8) : '8');
    setLocation(first?.siteLocation ?? '');
    setDate(todayISO());
    setOperator('');
    setFuelLiters('130');
    setNotes('');
    setError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await recordHmEntry({
        date,
        unitId: Number(unitId),
        operator: operator.trim() || '-',
        hmStart: Number(hmStart),
        hmEnd: Number(hmEnd),
        fuelLiters: Math.max(0, Number(fuelLiters) || 0),
        location: location.trim() || '-',
        notes: notes.trim() || '-',
      });
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan rekap HM.');
    }
  };

  return (
    <div className="space-y-4">
      {!canLog && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-ink-2">
          <Lock className="h-3.5 w-3.5 text-accent" />
          <span>Mode baca saja — input rekap HM khusus role Workshop / Owner.</span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Jam Kerja Terfilter</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {formatNumber(totalHours, 1)} HM
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Pemakaian Solar</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {formatNumber(totalFuel)} Liter
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Rata-rata Konsumsi</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {totalHours > 0 ? formatNumber(totalFuel / totalHours, 1) : '0'} L/HM
          </div>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari unit, operator, lokasi..."
        filters={
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            aria-label="Filter unit HM"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Unit</option>
            {units.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {u.code} — HM {formatNumber(u.currentHM)}
              </option>
            ))}
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'rekap-hm-unit',
            ['Tanggal', 'Unit', 'Operator', 'HM Awal', 'HM Akhir', 'Jam Kerja', 'BBM (L)', 'Lokasi', 'Catatan'],
            filtered.map((l) => [
              l.date,
              l.unitCode,
              l.operator,
              l.hmStart,
              l.hmEnd,
              l.hoursWorked,
              l.fuelLiters,
              l.location,
              l.notes,
            ])
          )
        }
        addLabel={canLog ? 'Input Rekap HM' : undefined}
        onAdd={canLog ? openDrawer : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data rekap HM"
          description="Catat HM awal dan akhir setiap hari untuk melacak jam kerja unit sekaligus memperbarui jadwal servis otomatis."
          actionLabel={canLog ? 'Input Rekap HM' : undefined}
          onAction={canLog ? openDrawer : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Operator</th>
                  <th className="px-4 py-3 text-right">HM Awal → Akhir</th>
                  <th className="px-4 py-3 text-right">Jam Kerja</th>
                  <th className="px-4 py-3 text-right">Solar (L)</th>
                  <th className="px-4 py-3">Lokasi &amp; Pekerjaan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-2">
                      {formatDateID(l.date)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                      {l.unitCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-ink">{l.operator}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {formatNumber(l.hmStart)} → {formatNumber(l.hmEnd)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      +{formatNumber(l.hoursWorked, 1)} jam
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {formatNumber(l.fuelLiters)} L
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">
                      <div className="font-medium text-ink">{l.location}</div>
                      <div>{l.notes}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Input Rekap Hour Meter (HM)"
        description="HM aktual unit & sisa HM jadwal servis akan ikut ter-update otomatis."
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
              form="hm-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Rekap HM
            </button>
          </div>
        }
      >
        <form id="hm-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Unit *</label>
              <select
                value={unitId}
                onChange={(e) => {
                  const val = e.target.value;
                  setUnitId(val);
                  const found = units.find((u) => String(u.id) === val);
                  if (found) {
                    setHmStart(String(found.currentHM));
                    setHmEnd(String(found.currentHM + 8));
                    setLocation(found.siteLocation);
                  }
                }}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {units.map((u) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.code} — {u.name} (HM {u.currentHM})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Tanggal</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Operator *</label>
            <input
              type="text"
              required
              value={operator}
              onChange={(e) => setOperator(e.target.value)}
              aria-label="Nama operator unit"
              placeholder="Bambang Sutrisno"
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">HM Awal</label>
              <input
                type="number"
                step="0.1"
                value={hmStart}
                onChange={(e) => setHmStart(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">HM Akhir</label>
              <input
                type="number"
                step="0.1"
                value={hmEnd}
                onChange={(e) => setHmEnd(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Solar (Liter)</label>
              <input
                type="number"
                min={0}
                value={fuelLiters}
                onChange={(e) => setFuelLiters(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Lokasi Kerja</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Catatan Pekerjaan</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
