import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lock, UserMinus } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db } from '../../db/database';
import type { Employee, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

const DIVISIONS: Employee['division'][] = [
  'Workshop',
  'Gudang',
  'Operasional Unit',
  'Kebun',
  'Finance & Admin',
];

export function EmployeesPage({ activeRole }: { activeRole: UserRole }) {
  const canManage = canPerform(activeRole, 'HR_MANAGE');
  const employees = useLiveQuery(() => db.employees.orderBy('nik').toArray(), [], []);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AKTIF' | 'RESIGN'>('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [resignTarget, setResignTarget] = useState<Employee | null>(null);

  const [nik, setNik] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [division, setDivision] = useState<Employee['division']>('Workshop');
  const [joinDate, setJoinDate] = useState(todayISO());
  const [phone, setPhone] = useState('');
  const [leaveQuota, setLeaveQuota] = useState('12');

  const [resignDate, setResignDate] = useState(todayISO());
  const [resignReason, setResignReason] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const filtered = employees.filter((e) => {
    const matchStatus = statusFilter === 'ALL' || e.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      e.nik.toLowerCase().includes(q) ||
      e.name.toLowerCase().includes(q) ||
      e.role.toLowerCase().includes(q) ||
      e.division.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const activeCount = employees.filter((e) => e.status === 'AKTIF').length;
  const resignCount = employees.filter((e) => e.status === 'RESIGN').length;

  const openAdd = () => {
    setNik(`TL-${String(employees.length + 1).padStart(3, '0')}`);
    setName('');
    setRole('');
    setDivision('Workshop');
    setJoinDate(todayISO());
    setPhone('');
    setLeaveQuota('12');
    setAddError(null);
    setAddOpen(true);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const cleanNik = nik.trim();
    if (employees.some((emp) => emp.nik.trim().toLowerCase() === cleanNik.toLowerCase())) {
      setAddError(`NIK "${cleanNik}" sudah terdaftar.`);
      return;
    }
    const parsedQuota = Number(leaveQuota);
    const safeQuota =
      leaveQuota.trim() !== '' && Number.isFinite(parsedQuota) && parsedQuota >= 0
        ? Math.floor(parsedQuota)
        : 12;
    await db.employees.add({
      nik: cleanNik,
      name: name.trim(),
      role: role.trim(),
      division,
      joinDate,
      phone: phone.trim() || '-',
      status: 'AKTIF',
      leaveQuota: safeQuota,
      leaveUsed: 0,
    });
    setAddOpen(false);
  };

  const openResign = (emp: Employee) => {
    setResignTarget(emp);
    setResignDate(todayISO());
    setResignReason('');
  };

  const handleResign = async (e: FormEvent) => {
    e.preventDefault();
    if (!resignTarget?.id) return;
    await db.employees.update(resignTarget.id, {
      status: 'RESIGN',
      resignDate,
      resignReason: resignReason.trim() || '-',
    });
    setResignTarget(null);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Karyawan Terdaftar</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {employees.length} Orang
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Karyawan Aktif (Masuk)</div>
          <div className="mt-1 font-mono text-lg font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {activeCount} Orang
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Riwayat Resign</div>
          <div className="mt-1 font-mono text-lg font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
            {resignCount} Orang
          </div>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari NIK, nama, jabatan, divisi..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'AKTIF' | 'RESIGN')}
            aria-label="Filter status karyawan"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua (Aktif &amp; Resign)</option>
            <option value="AKTIF">Aktif Saja</option>
            <option value="RESIGN">Resign Saja</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'data-karyawan',
            ['NIK', 'Nama', 'Jabatan', 'Divisi', 'Tgl Masuk', 'No HP', 'Status', 'Tgl Resign', 'Alasan Resign'],
            filtered.map((e) => [
              e.nik,
              e.name,
              e.role,
              e.division,
              e.joinDate,
              e.phone,
              e.status,
              e.resignDate ?? '-',
              e.resignReason ?? '-',
            ])
          )
        }
        addLabel={canManage ? 'Tambah Karyawan Masuk' : undefined}
        onAdd={canManage ? openAdd : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data karyawan"
          description="Catat karyawan baru masuk dan kelola status resign secara terpusat."
          actionLabel={canManage ? 'Tambah Karyawan' : undefined}
          onAction={canManage ? openAdd : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">NIK &amp; Nama</th>
                  <th className="px-4 py-3">Jabatan &amp; Divisi</th>
                  <th className="px-4 py-3">Tgl Masuk</th>
                  <th className="px-4 py-3">Sisa Cuti</th>
                  <th className="px-4 py-3">Status &amp; Resign</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((emp) => (
                  <tr key={emp.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{emp.name}</div>
                      <div className="font-mono text-xs text-ink-2">
                        {emp.nik} · {emp.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-ink">{emp.role}</div>
                      <div className="text-ink-2">{emp.division}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-2">
                      {formatDateID(emp.joinDate)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      {Math.max(0, emp.leaveQuota - emp.leaveUsed)} / {emp.leaveQuota} hari
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <StatusBadge status={emp.status} />
                      {emp.status === 'RESIGN' && (
                        <div className="mt-1 text-[11px] text-ink-2">
                          {formatDateID(emp.resignDate ?? '')} · {emp.resignReason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {emp.status === 'AKTIF' && (
                        canManage ? (
                          <button
                            type="button"
                            onClick={() => openResign(emp)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-500/25 bg-rose-500/10 px-2.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                            <span>Proses Resign</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                            <Lock className="h-3 w-3" />
                            HRD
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
        title="Tambah Karyawan Masuk"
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
              form="emp-add-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Karyawan
            </button>
          </div>
        }
      >
        <form id="emp-add-form" onSubmit={handleAdd} className="space-y-4">
          {addError && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {addError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">NIK *</label>
              <input
                type="text"
                required
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Tanggal Masuk</label>
              <input
                type="date"
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Lengkap *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Jabatan *</label>
              <input
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Divisi</label>
              <select
                value={division}
                onChange={(e) => setDivision(e.target.value as Employee['division'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {DIVISIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">No. HP</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Kuota Cuti (Hari)</label>
              <input
                type="number"
                min={0}
                value={leaveQuota}
                onChange={(e) => setLeaveQuota(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>
        </form>
      </Drawer>

      <Drawer
        open={resignTarget !== null}
        onClose={() => setResignTarget(null)}
        title="Proses Karyawan Resign"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResignTarget(null)}
              className="h-9 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink-2"
            >
              Batal
            </button>
            <button
              type="submit"
              form="emp-resign-form"
              className="h-9 rounded-lg bg-[#B91C1C] px-4 text-sm font-medium text-white hover:bg-[#991B1B]"
            >
              Konfirmasi Resign
            </button>
          </div>
        }
      >
        {resignTarget && (
          <form id="emp-resign-form" onSubmit={handleResign} className="space-y-4">
            <div className="glass-subtle rounded-xl p-3 text-xs">
              <div className="font-semibold text-ink">
                {resignTarget.name} ({resignTarget.nik})
              </div>
              <div className="text-ink-2">
                {resignTarget.role} — {resignTarget.division}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Tanggal Resign *</label>
              <input
                type="date"
                required
                value={resignDate}
                onChange={(e) => setResignDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Alasan Resign *</label>
              <textarea
                rows={3}
                required
                value={resignReason}
                onChange={(e) => setResignReason(e.target.value)}
                className="w-full rounded-lg border border-line p-3 text-sm"
              />
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
