import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lock, Trash2 } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db } from '../../db/database';
import type { AttendanceRecord, UserRole } from '../../db/types';
import { currentMonthISO, exportToCsv, formatDateID, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function AttendancePage({ activeRole }: { activeRole: UserRole }) {
  const canManage = canPerform(activeRole, 'HR_MANAGE');
  const employees = useLiveQuery(
    () => db.employees.where('status').equals('AKTIF').toArray(),
    [],
    []
  );
  const records = useLiveQuery(
    () => db.attendanceRecords.orderBy('date').reverse().toArray(),
    [],
    []
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IJIN' | 'SAKIT' | 'ALPA'>('ALL');
  const [monthFilter, setMonthFilter] = useState(currentMonthISO());
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [employeeId, setEmployeeId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [status, setStatus] = useState<AttendanceRecord['status']>('IJIN');
  const [notes, setNotes] = useState('');

  const filtered = records.filter((r) => {
    const matchMonth = !monthFilter || r.date.startsWith(monthFilter);
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.employeeName.toLowerCase().includes(q) ||
      r.division.toLowerCase().includes(q) ||
      r.notes.toLowerCase().includes(q);
    return matchMonth && matchStatus && matchSearch;
  });

  const countIjin = filtered.filter((r) => r.status === 'IJIN').length;
  const countSakit = filtered.filter((r) => r.status === 'SAKIT').length;
  const countAlpa = filtered.filter((r) => r.status === 'ALPA').length;

  const openDrawer = () => {
    setEmployeeId(employees[0]?.id ? String(employees[0].id) : '');
    setDate(todayISO());
    setStatus('IJIN');
    setNotes('');
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const emp = employees.find((item) => String(item.id) === employeeId);
    if (!emp) return;
    await db.attendanceRecords.add({
      date,
      employeeId: emp.id!,
      employeeName: emp.name,
      division: emp.division,
      status,
      notes: notes.trim() || '-',
    });
    setDrawerOpen(false);
  };

  return (
    <div className="space-y-4">
      {!canManage && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-ink-2">
          <Lock className="h-3.5 w-3.5 text-accent" />
          <span>Mode baca saja — input &amp; hapus absensi khusus role HRD / Owner.</span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Ijin (Periode Terfilter)</div>
          <div className="mt-1 font-mono text-lg font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
            {countIjin} Hari
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Sakit (Periode Terfilter)</div>
          <div className="mt-1 font-mono text-lg font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
            {countSakit} Hari
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Alpa (Periode Terfilter)</div>
          <div className="mt-1 font-mono text-lg font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
            {countAlpa} Hari
          </div>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama karyawan, divisi, keterangan..."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filter bulan absensi"
              className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'IJIN' | 'SAKIT' | 'ALPA')}
              aria-label="Filter jenis ketidakhadiran"
              className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
            >
              <option value="ALL">Semua (Ijin, Sakit, Alpa)</option>
              <option value="IJIN">Ijin</option>
              <option value="SAKIT">Sakit</option>
              <option value="ALPA">Alpa</option>
            </select>
          </div>
        }
        onExportCsv={() =>
          exportToCsv(
            'rekap-absensi-karyawan',
            ['Tanggal', 'Nama Karyawan', 'Divisi', 'Status', 'Keterangan'],
            filtered.map((r) => [r.date, r.employeeName, r.division, r.status, r.notes])
          )
        }
        addLabel={canManage ? 'Input Absensi' : undefined}
        onAdd={canManage ? openDrawer : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada catatan ijin / sakit / alpa"
          description="Catat ketidakhadiran karyawan (Ijin, Sakit, Alpa) pada periode yang dipilih."
          actionLabel={canManage ? 'Input Absensi' : undefined}
          onAction={canManage ? openDrawer : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Nama Karyawan</th>
                  <th className="px-4 py-3">Divisi</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-2">
                      {formatDateID(r.date)}
                    </td>
                    <td className="px-4 py-3 font-medium text-ink">{r.employeeName}</td>
                    <td className="px-4 py-3 text-xs text-ink-2">{r.division}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">{r.notes}</td>
                    <td className="px-4 py-3 text-right">
                      {canManage ? (
                        <button
                          type="button"
                          onClick={() => r.id && db.attendanceRecords.delete(r.id)}
                          aria-label={`Hapus catatan absensi ${r.employeeName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                          <Lock className="h-3 w-3" />
                          HRD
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
        title="Input Absensi (Ijin / Sakit / Alpa)"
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
              form="att-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Absensi
            </button>
          </div>
        }
      >
        <form id="att-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Karyawan Aktif *</label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={String(emp.id)}>
                  {emp.nik} — {emp.name} ({emp.division})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Tanggal</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Status Kehadiran</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AttendanceRecord['status'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="IJIN">Ijin</option>
                <option value="SAKIT">Sakit</option>
                <option value="ALPA">Alpa</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Keterangan</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              aria-label="Keterangan ketidakhadiran"
              placeholder="Surat dokter / ijin keperluan keluarga / tanpa keterangan..."
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
