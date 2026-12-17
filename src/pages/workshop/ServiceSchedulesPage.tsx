import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { completeServiceSchedule, db } from '../../db/database';
import type { ServiceSchedule, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatNumber, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function ServiceSchedulesPage({ activeRole }: { activeRole: UserRole }) {
  const canLog = canPerform(activeRole, 'WORKSHOP_LOG');
  const units = useLiveQuery(() => db.units.orderBy('code').toArray(), [], []);
  const schedules = useLiveQuery(() => db.serviceSchedules.toArray(), [], []);

  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [unitId, setUnitId] = useState('');
  const [serviceType, setServiceType] = useState<ServiceSchedule['serviceType']>('PM 250');
  const [intervalHM, setIntervalHM] = useState('250');
  const [lastServiceHM, setLastServiceHM] = useState('0');
  const [lastServiceDate, setLastServiceDate] = useState(todayISO());
  const [notes, setNotes] = useState('');

  const unitMap = new Map(units.map((u) => [u.id, u]));

  const enriched = schedules
    .map((s) => {
      const unit = unitMap.get(s.unitId);
      const currentHM = unit?.currentHM ?? 0;
      const remaining = s.nextServiceHM - currentHM;
      const health: 'OVERDUE' | 'SEGERA' | 'AMAN' =
        remaining <= 0 ? 'OVERDUE' : remaining <= 50 ? 'SEGERA' : 'AMAN';
      return {
        ...s,
        unitName: unit?.name ?? '-',
        currentHM,
        remaining,
        health,
      };
    })
    .filter((s) => {
      const q = search.trim().toLowerCase();
      return (
        !q ||
        s.unitCode.toLowerCase().includes(q) ||
        s.unitName.toLowerCase().includes(q) ||
        s.serviceType.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.remaining - b.remaining);

  const openDrawer = () => {
    const first = units[0];
    setUnitId(first?.id ? String(first.id) : '');
    setServiceType('PM 250');
    setIntervalHM('250');
    setLastServiceHM(first ? String(first.currentHM) : '0');
    setLastServiceDate(todayISO());
    setNotes('');
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const unit = units.find((u) => String(u.id) === unitId);
    if (!unit) return;
    const interval = Math.max(50, Number(intervalHM) || 250);
    const lastHM = Math.max(0, Number(lastServiceHM) || 0);

    await db.serviceSchedules.add({
      unitId: unit.id!,
      unitCode: unit.code,
      serviceType,
      intervalHM: interval,
      lastServiceHM: lastHM,
      nextServiceHM: lastHM + interval,
      lastServiceDate,
      notes: notes.trim() || '-',
    });
    setDrawerOpen(false);
  };

  return (
    <div className="space-y-4">
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari unit, tipe PM, catatan..."
        onExportCsv={() =>
          exportToCsv(
            'rekap-jadwal-servis',
            ['Unit', 'Model', 'Tipe PM', 'HM Aktual', 'Servis Terakhir', 'Target Berikutnya', 'Sisa HM', 'Status', 'Catatan'],
            enriched.map((s) => [
              s.unitCode,
              s.unitName,
              s.serviceType,
              s.currentHM,
              s.lastServiceHM,
              s.nextServiceHM,
              s.remaining,
              s.health,
              s.notes,
            ])
          )
        }
        addLabel={canLog ? 'Tambah Jadwal Servis' : undefined}
        onAdd={canLog ? openDrawer : undefined}
      />

      {enriched.length === 0 ? (
        <EmptyState
          title="Belum ada jadwal servis"
          description="Atur jadwal PM 250/500/1000/2000 tiap unit agar sistem memantau sisa HM secara otomatis."
          actionLabel={canLog ? 'Tambah Jadwal' : undefined}
          onAction={canLog ? openDrawer : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Tipe Servis</th>
                  <th className="px-4 py-3 text-right">HM Aktual</th>
                  <th className="px-4 py-3 text-right">Target HM Berikutnya</th>
                  <th className="px-4 py-3 text-right">Sisa HM</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Catatan &amp; Tgl Terakhir</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {enriched.map((s) => (
                  <tr key={s.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-ink">
                        {s.unitCode}
                      </div>
                      <div className="text-xs text-ink-2">{s.unitName}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                      {s.serviceType}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {formatNumber(s.currentHM)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatNumber(s.nextServiceHM)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                        s.remaining <= 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : s.remaining <= 50
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {s.remaining <= 0
                        ? `Lewat ${Math.abs(s.remaining)} HM`
                        : `${formatNumber(s.remaining)} HM`}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.health} />
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">
                      <div>{s.notes}</div>
                      <div className="text-[11px] text-ink-3">
                        Terakhir: {formatDateID(s.lastServiceDate)} ({formatNumber(s.lastServiceHM)} HM)
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canLog ? (
                        <button
                          type="button"
                          onClick={() => s.id && completeServiceSchedule(s.id, todayISO())}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Servis Selesai</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                          <Lock className="h-3 w-3" />
                          Workshop
                        </span>
                      )}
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
        title="Tambah Jadwal Servis Berkala (PM)"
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
              form="srv-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Jadwal
            </button>
          </div>
        }
      >
        <form id="srv-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Unit</label>
            <select
              value={unitId}
              onChange={(e) => {
                const val = e.target.value;
                setUnitId(val);
                const u = units.find((item) => String(item.id) === val);
                if (u) setLastServiceHM(String(u.currentHM));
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Tipe PM</label>
              <select
                value={serviceType}
                onChange={(e) => {
                  const val = e.target.value as ServiceSchedule['serviceType'];
                  setServiceType(val);
                  const num = val.replace('PM ', '');
                  setIntervalHM(num);
                }}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="PM 250">PM 250</option>
                <option value="PM 500">PM 500</option>
                <option value="PM 1000">PM 1000</option>
                <option value="PM 2000">PM 2000</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Interval (HM)</label>
              <input
                type="number"
                min={50}
                value={intervalHM}
                onChange={(e) => setIntervalHM(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">HM Servis Terakhir</label>
              <input
                type="number"
                min={0}
                value={lastServiceHM}
                onChange={(e) => setLastServiceHM(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Tgl Servis Terakhir</label>
              <input
                type="date"
                value={lastServiceDate}
                onChange={(e) => setLastServiceDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Catatan Item Servis</label>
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
