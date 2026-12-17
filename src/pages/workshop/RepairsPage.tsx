import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db } from '../../db/database';
import type { RepairRecap, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatIDR, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function RepairsPage({ activeRole }: { activeRole: UserRole }) {
  const canLog = canPerform(activeRole, 'WORKSHOP_LOG');
  const units = useLiveQuery(() => db.units.orderBy('code').toArray(), [], []);
  const repairs = useLiveQuery(() => db.repairRecaps.orderBy('date').reverse().toArray(), [], []);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [unitId, setUnitId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [complaint, setComplaint] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [mechanic, setMechanic] = useState('');
  const [downtimeHours, setDowntimeHours] = useState('4');
  const [partsUsed, setPartsUsed] = useState('');
  const [cost, setCost] = useState('0');
  const [status, setStatus] = useState<RepairRecap['status']>('SELESAI');

  const filtered = repairs.filter((r) => {
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.unitCode.toLowerCase().includes(q) ||
      r.complaint.toLowerCase().includes(q) ||
      r.actionTaken.toLowerCase().includes(q) ||
      r.mechanic.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openDrawer = () => {
    setUnitId(units[0]?.id ? String(units[0].id) : '');
    setDate(todayISO());
    setComplaint('');
    setActionTaken('');
    setMechanic('');
    setDowntimeHours('4');
    setPartsUsed('');
    setCost('0');
    setStatus('SELESAI');
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const unit = units.find((u) => String(u.id) === unitId);
    if (!unit) return;
    await db.repairRecaps.add({
      date,
      unitId: unit.id!,
      unitCode: unit.code,
      complaint: complaint.trim(),
      actionTaken: actionTaken.trim(),
      mechanic: mechanic.trim() || '-',
      downtimeHours: Math.max(0, Number(downtimeHours) || 0),
      partsUsed: partsUsed.trim() || '-',
      cost: Math.max(0, Number(cost) || 0),
      status,
    });
    setDrawerOpen(false);
  };

  return (
    <div className="space-y-4">
      {!canLog && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-ink-2">
          <Lock className="h-3.5 w-3.5 text-accent" />
          <span>Mode baca saja — pencatatan perbaikan unit khusus role Workshop / Owner.</span>
        </div>
      )}
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari unit, keluhan, tindakan, mekanik..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status perbaikan"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="SELESAI">Selesai</option>
            <option value="MONITORING">Monitoring</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'rekap-hasil-perbaikan-unit',
            ['Tanggal', 'Unit', 'Keluhan', 'Tindakan', 'Part Terpakai', 'Mekanik', 'Downtime (Jam)', 'Biaya', 'Status'],
            filtered.map((r) => [
              r.date,
              r.unitCode,
              r.complaint,
              r.actionTaken,
              r.partsUsed,
              r.mechanic,
              r.downtimeHours,
              r.cost,
              r.status,
            ])
          )
        }
        addLabel={canLog ? 'Catat Perbaikan Unit' : undefined}
        onAdd={canLog ? openDrawer : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada rekap hasil perbaikan"
          description="Dokumentasikan setiap pekerjaan perbaikan unit beserta part terpakai dan durasi downtime."
          actionLabel={canLog ? 'Catat Perbaikan' : undefined}
          onAction={canLog ? openDrawer : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Tanggal &amp; Unit</th>
                  <th className="px-4 py-3">Keluhan &amp; Tindakan</th>
                  <th className="px-4 py-3">Part Terpakai</th>
                  <th className="px-4 py-3">Mekanik</th>
                  <th className="px-4 py-3 text-right">Downtime</th>
                  <th className="px-4 py-3 text-right">Biaya</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <div className="font-mono font-semibold text-ink">{r.unitCode}</div>
                      <div className="text-ink-2">{formatDateID(r.date)}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-ink">{r.complaint}</div>
                      <div className="mt-0.5 text-ink-2">{r.actionTaken}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">{r.partsUsed}</td>
                    <td className="px-4 py-3 text-xs font-medium text-ink">{r.mechanic}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {r.downtimeHours} jam
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatIDR(r.cost)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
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
        title="Catat Hasil Perbaikan Unit"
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
              form="repair-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Hasil Perbaikan
            </button>
          </div>
        }
      >
        <form id="repair-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Unit</label>
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {units.map((u) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.code} — {u.name}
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
            <label className="mb-1 block text-xs font-medium text-ink-2">Keluhan / Kerusakan *</label>
            <input
              type="text"
              required
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Tindakan Perbaikan *</label>
            <textarea
              rows={2}
              required
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Mekanik</label>
              <input
                type="text"
                value={mechanic}
                onChange={(e) => setMechanic(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as RepairRecap['status'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="SELESAI">Selesai</option>
                <option value="MONITORING">Monitoring</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Sparepart yang Digunakan</label>
            <input
              type="text"
              value={partsUsed}
              onChange={(e) => setPartsUsed(e.target.value)}
              aria-label="Sparepart yang digunakan"
              placeholder="Contoh: Seal Kit Boom (1 set)"
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Downtime (Jam)</label>
              <input
                type="number"
                step="0.5"
                min={0}
                value={downtimeHours}
                onChange={(e) => setDowntimeHours(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Total Biaya (Rp)</label>
              <input
                type="number"
                min={0}
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
