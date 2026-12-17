import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { completePendingJob, db } from '../../db/database';
import type { PendingJob, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function PendingJobsPage({ activeRole }: { activeRole: UserRole }) {
  const canLog = canPerform(activeRole, 'WORKSHOP_LOG');
  const units = useLiveQuery(() => db.units.orderBy('code').toArray(), [], []);
  const jobs = useLiveQuery(() => db.pendingJobs.orderBy('createdDate').reverse().toArray(), [], []);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [resolveJob, setResolveJob] = useState<PendingJob | null>(null);

  // Add job form
  const [unitId, setUnitId] = useState('');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<PendingJob['priority']>('SEDANG');
  const [blocker, setBlocker] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [targetDate, setTargetDate] = useState(todayISO());

  // Resolve to repair form
  const [actionTaken, setActionTaken] = useState('');
  const [mechanic, setMechanic] = useState('');
  const [downtimeHours, setDowntimeHours] = useState('3');
  const [partsUsed, setPartsUsed] = useState('');
  const [cost, setCost] = useState('0');

  const filtered = jobs.filter((j) => {
    const matchStatus = statusFilter === 'ALL' || j.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      j.unitCode.toLowerCase().includes(q) ||
      j.title.toLowerCase().includes(q) ||
      j.blocker.toLowerCase().includes(q) ||
      j.assignedTo.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openAdd = () => {
    setUnitId(units[0]?.id ? String(units[0].id) : '');
    setTitle('');
    setPriority('SEDANG');
    setBlocker('');
    setAssignedTo('');
    setTargetDate(todayISO());
    setAddOpen(true);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const u = units.find((item) => String(item.id) === unitId);
    if (!u) return;
    await db.pendingJobs.add({
      createdDate: todayISO(),
      unitId: u.id!,
      unitCode: u.code,
      title: title.trim(),
      priority,
      blocker: blocker.trim() || '-',
      assignedTo: assignedTo.trim() || '-',
      targetDate,
      status: 'PENDING',
    });
    setAddOpen(false);
  };

  const openResolve = (job: PendingJob) => {
    setResolveJob(job);
    setActionTaken('');
    setMechanic(job.assignedTo);
    setDowntimeHours('3');
    setPartsUsed('');
    setCost('0');
  };

  const handleResolve = async (e: FormEvent) => {
    e.preventDefault();
    if (!resolveJob?.id) return;
    await completePendingJob(resolveJob.id, {
      actionTaken: actionTaken.trim(),
      mechanic: mechanic.trim() || '-',
      downtimeHours: Math.max(0, Number(downtimeHours) || 0),
      partsUsed: partsUsed.trim() || '-',
      cost: Math.max(0, Number(cost) || 0),
      date: todayISO(),
    });
    setResolveJob(null);
  };

  return (
    <div className="space-y-4">
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari pekerjaan, unit, kendala, PIC..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status job pending"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="PENDING">Pending</option>
            <option value="PROSES">Proses</option>
            <option value="SELESAI">Selesai</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'rekap-job-pending',
            ['Tanggal', 'Unit', 'Pekerjaan', 'Prioritas', 'Kendala/Blocker', 'PIC', 'Target', 'Status'],
            filtered.map((j) => [
              j.createdDate,
              j.unitCode,
              j.title,
              j.priority,
              j.blocker,
              j.assignedTo,
              j.targetDate,
              j.status,
            ])
          )
        }
        addLabel={canLog ? 'Tambah Job Pending' : undefined}
        onAdd={canLog ? openAdd : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada job pending"
          description="Catat pekerjaan yang tertunda (tunggu part, unit masih dipakai, dll) agar tidak terlewat."
          actionLabel={canLog ? 'Tambah Job Pending' : undefined}
          onAction={canLog ? openAdd : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Unit &amp; Tgl</th>
                  <th className="px-4 py-3">Pekerjaan &amp; Kendala</th>
                  <th className="px-4 py-3">Prioritas</th>
                  <th className="px-4 py-3">PIC &amp; Target</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((j) => (
                  <tr key={j.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <div className="font-mono font-semibold text-ink">{j.unitCode}</div>
                      <div className="text-ink-2">{formatDateID(j.createdDate)}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-ink">{j.title}</div>
                      <div className="mt-0.5 text-ink-2">Kendala: {j.blocker}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={j.priority} />
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-ink">{j.assignedTo}</div>
                      <div className="text-ink-2">Target: {formatDateID(j.targetDate)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={j.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {j.status !== 'SELESAI' && (
                        canLog ? (
                          <button
                            type="button"
                            onClick={() => openResolve(j)}
                            className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Selesaikan</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                            <Lock className="h-3 w-3" />
                            Workshop
                          </span>
                        )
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
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Tambah Job Pending Workshop"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="h-9 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink-2"
            >
              Batal
            </button>
            <button
              type="submit"
              form="job-add-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Job Pending
            </button>
          </div>
        }
      >
        <form id="job-add-form" onSubmit={handleAdd} className="space-y-4">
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
              <label className="mb-1 block text-xs font-medium text-ink-2">Prioritas</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PendingJob['priority'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="TINGGI">Tinggi</option>
                <option value="SEDANG">Sedang</option>
                <option value="RENDAH">Rendah</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Judul Pekerjaan *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Kendala / Blocker *</label>
            <textarea
              rows={2}
              required
              value={blocker}
              onChange={(e) => setBlocker(e.target.value)}
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">PIC Mekanik</label>
              <input
                type="text"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Target Selesai</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>
        </form>
      </Drawer>

      <Drawer
        open={resolveJob !== null}
        onClose={() => setResolveJob(null)}
        title="Selesaikan Job &amp; Catat ke Hasil Perbaikan"
        description="Otomatis menutup job pending dan menambahkan riwayat di Rekap Hasil Perbaikan Unit."
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResolveJob(null)}
              className="h-9 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink-2"
            >
              Batal
            </button>
            <button
              type="submit"
              form="job-resolve-form"
              className="h-9 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Tandai Selesai
            </button>
          </div>
        }
      >
        {resolveJob && (
          <form id="job-resolve-form" onSubmit={handleResolve} className="space-y-4">
            <div className="glass-subtle rounded-xl p-3 text-xs">
              <div className="font-mono font-semibold text-ink">{resolveJob.unitCode}</div>
              <div className="mt-0.5 text-ink">{resolveJob.title}</div>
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
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Part Terpakai</label>
              <input
                type="text"
                value={partsUsed}
                onChange={(e) => setPartsUsed(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Biaya (Rp)</label>
              <input
                type="number"
                min={0}
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
