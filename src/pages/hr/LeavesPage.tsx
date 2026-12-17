import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Lock, X } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db, decideLeaveRequest } from '../../db/database';
import type { UserRole } from '../../db/types';
import { exportToCsv, formatDateID, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function LeavesPage({ activeRole }: { activeRole: UserRole }) {
  const canApprove = canPerform(activeRole, 'LEAVE_APPROVE');
  const employees = useLiveQuery(
    () => db.employees.where('status').equals('AKTIF').toArray(),
    [],
    []
  );
  const leaves = useLiveQuery(() => db.leaveRequests.orderBy('startDate').reverse().toArray(), [], []);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [employeeId, setEmployeeId] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [days, setDays] = useState('1');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const empMap = new Map(employees.map((e) => [e.id, e]));

  const filtered = leaves.filter((l) => {
    const matchStatus = statusFilter === 'ALL' || l.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      l.employeeName.toLowerCase().includes(q) ||
      l.division.toLowerCase().includes(q) ||
      l.reason.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openDrawer = () => {
    setEmployeeId(employees[0]?.id ? String(employees[0].id) : '');
    setStartDate(todayISO());
    setEndDate(todayISO());
    setDays('1');
    setReason('');
    setError(null);
    setFormError(null);
    setDrawerOpen(true);
  };

  const updateDateRange = (nextStart: string, nextEnd: string) => {
    setStartDate(nextStart);
    setEndDate(nextEnd);
    if (nextStart && nextEnd && nextEnd >= nextStart) {
      const sMs = new Date(`${nextStart}T00:00:00`).getTime();
      const eMs = new Date(`${nextEnd}T00:00:00`).getTime();
      const diff = Math.round((eMs - sMs) / 86_400_000) + 1;
      setDays(String(Math.max(1, diff)));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const emp = employees.find((item) => String(item.id) === employeeId);
    if (!emp) return;
    if (endDate < startDate) {
      setFormError('Tanggal selesai cuti tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    const dayCount = Math.max(1, Number(days) || 1);
    const remain = emp.leaveQuota - emp.leaveUsed;
    if (dayCount > remain) {
      setFormError(`Pengajuan ${dayCount} hari melebihi sisa kuota cuti ${emp.name} (${Math.max(0, remain)} hari).`);
      return;
    }
    await db.leaveRequests.add({
      employeeId: emp.id!,
      employeeName: emp.name,
      division: emp.division,
      startDate,
      endDate,
      days: dayCount,
      reason: reason.trim(),
      status: 'PENDING',
    });
    setDrawerOpen(false);
  };

  const handleDecision = async (id: number, decision: 'DISETUJUI' | 'DITOLAK') => {
    setError(null);
    try {
      await decideLeaveRequest(id, decision);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses pengajuan cuti.');
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama karyawan, divisi, alasan cuti..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status cuti"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="PENDING">Pending</option>
            <option value="DISETUJUI">Disetujui</option>
            <option value="DITOLAK">Ditolak</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'rekap-cuti-karyawan',
            ['Nama Karyawan', 'Divisi', 'Mulai', 'Selesai', 'Durasi (Hari)', 'Alasan', 'Status'],
            filtered.map((l) => [
              l.employeeName,
              l.division,
              l.startDate,
              l.endDate,
              l.days,
              l.reason,
              l.status,
            ])
          )
        }
        addLabel="Ajukan Cuti Karyawan"
        onAdd={openDrawer}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada pengajuan cuti"
          description="Ajukan cuti tahunan karyawan dan setujui langsung untuk memotong kuota otomatis."
          actionLabel="Ajukan Cuti"
          onAction={openDrawer}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Karyawan &amp; Divisi</th>
                  <th className="px-4 py-3">Tanggal Cuti</th>
                  <th className="px-4 py-3 text-right">Durasi</th>
                  <th className="px-4 py-3 text-right">Sisa Kuota</th>
                  <th className="px-4 py-3">Alasan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((l) => {
                  const emp = empMap.get(l.employeeId);
                  const remain = emp ? Math.max(0, emp.leaveQuota - emp.leaveUsed) : '-';
                  return (
                    <tr key={l.id} className="hover:bg-subtle/40">
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{l.employeeName}</div>
                        <div className="text-xs text-ink-2">{l.division}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-2">
                        {formatDateID(l.startDate)} — {formatDateID(l.endDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                        {l.days} hari
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-ink-2 tabular-nums">
                        {remain} hari
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-2">{l.reason}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={l.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {l.status === 'PENDING' && l.id && (
                          canApprove ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDecision(l.id!, 'DISETUJUI')}
                                aria-label={`Setujui cuti ${l.employeeName}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDecision(l.id!, 'DITOLAK')}
                                aria-label={`Tolak cuti ${l.employeeName}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                              <Lock className="h-3 w-3" />
                              HRD
                            </span>
                          )
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Ajukan Cuti Karyawan"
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
              form="leave-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Kirim Pengajuan Cuti
            </button>
          </div>
        }
      >
        <form id="leave-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {formError}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Karyawan Aktif *</label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={String(emp.id)}>
                  {emp.nik} — {emp.name} (Sisa {Math.max(0, emp.leaveQuota - emp.leaveUsed)} hari)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Mulai</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => updateDateRange(e.target.value, endDate)}
                className="h-10 w-full rounded-lg border border-line px-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Selesai</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => updateDateRange(startDate, e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Hari</label>
              <input
                type="number"
                min={1}
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Alasan Cuti *</label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
