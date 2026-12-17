import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Edit3, Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db } from '../../db/database';
import type { Unit, UserRole } from '../../db/types';
import { exportToCsv, formatNumber } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

const CATEGORIES: Unit['category'][] = [
  'Excavator',
  'Bulldozer',
  'Dump Truck',
  'Motor Grader',
  'Wheel Loader',
];

export function UnitsPage({ activeRole }: { activeRole: UserRole }) {
  const units = useLiveQuery(() => db.units.orderBy('code').toArray(), [], []);
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Unit['category']>('Excavator');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [currentHM, setCurrentHM] = useState('0');
  const [siteLocation, setSiteLocation] = useState('');
  const [status, setStatus] = useState<Unit['status']>('OPERASI');
  const [formError, setFormError] = useState<string | null>(null);

  const canManage = canPerform(activeRole, 'UNIT_MANAGE');

  const filtered = units.filter((u) => {
    const matchStatus = statusFilter === 'ALL' || u.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      u.code.toLowerCase().includes(q) ||
      u.name.toLowerCase().includes(q) ||
      u.brand.toLowerCase().includes(q) ||
      u.siteLocation.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openCreate = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setCategory('Excavator');
    setBrand('Komatsu');
    setModel('');
    setCurrentHM('0');
    setSiteLocation('');
    setStatus('OPERASI');
    setFormError(null);
    setDrawerOpen(true);
  };

  const openEdit = (u: Unit) => {
    setEditingId(u.id ?? null);
    setCode(u.code);
    setName(u.name);
    setCategory(u.category);
    setBrand(u.brand);
    setModel(u.model);
    setCurrentHM(String(u.currentHM));
    setSiteLocation(u.siteLocation);
    setStatus(u.status);
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanCode = code.trim().toUpperCase();
    const dup = units.find(
      (u) => u.code.trim().toUpperCase() === cleanCode && u.id !== editingId
    );
    if (dup) {
      setFormError(`Kode unit "${cleanCode}" sudah terdaftar (${dup.name}).`);
      return;
    }
    const payload: Omit<Unit, 'id'> = {
      code: cleanCode,
      name: name.trim(),
      category,
      brand: brand.trim(),
      model: model.trim(),
      currentHM: Math.max(0, Number(currentHM) || 0),
      siteLocation: siteLocation.trim() || '-',
      status,
    };
    if (editingId !== null) {
      await db.units.update(editingId, payload);
      pushToast(`Unit ${payload.code} diperbarui.`);
    } else {
      await db.units.add(payload);
      pushToast(`Unit baru ${payload.code} ditambahkan.`);
    }
    setDrawerOpen(false);
  };

  const cycleStatus = async (u: Unit, nextStatus: Unit['status']) => {
    if (!u.id || !canManage) return;
    await db.units.update(u.id, { status: nextStatus });
    pushToast(`Status ${u.code} diubah menjadi ${nextStatus}.`, 'info');
  };

  return (
    <div className="space-y-4">
      {!canManage && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-ink-2">
          <Lock className="h-3.5 w-3.5 text-accent" />
          <span>Mode baca saja — perubahan master &amp; status unit khusus role Workshop / Owner.</span>
        </div>
      )}

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari kode unit, model, brand, lokasi..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status unit"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm text-ink md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="OPERASI">Operasi</option>
            <option value="STANDBY">Standby</option>
            <option value="PERBAIKAN">Perbaikan</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'master-unit-armada',
            ['Kode Unit', 'Nama', 'Kategori', 'Brand', 'Model', 'HM Aktual', 'Lokasi Site', 'Status'],
            filtered.map((u) => [
              u.code,
              u.name,
              u.category,
              u.brand,
              u.model,
              u.currentHM,
              u.siteLocation,
              u.status,
            ])
          )
        }
        addLabel={canManage ? 'Tambah Unit' : undefined}
        onAdd={canManage ? openCreate : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data unit armada"
          description="Tambahkan unit alat berat untuk mulai mencatat HM, jadwal servis PM, dan history sparepart."
          actionLabel={canManage ? 'Tambah Unit' : undefined}
          onAction={canManage ? openCreate : undefined}
        />
      ) : (
        <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Kode &amp; Nama Unit</th>
                  <th className="px-4 py-3">Kategori &amp; Brand</th>
                  <th className="px-4 py-3 text-right">HM Aktual</th>
                  <th className="px-4 py-3">Lokasi Site</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-bold text-ink">{u.code}</div>
                      <div className="text-xs font-medium text-ink-2">{u.name}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-ink">{u.category}</div>
                      <div className="text-ink-3">
                        {u.brand} · {u.model}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-ink tabular-nums">
                      {formatNumber(u.currentHM)} HM
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">{u.siteLocation}</td>
                    <td className="px-4 py-3">
                      {canManage ? (
                        <select
                          value={u.status}
                          onChange={(e) => cycleStatus(u, e.target.value as Unit['status'])}
                          aria-label={`Ubah status ${u.code}`}
                          className="h-8 rounded-lg border border-line bg-subtle px-2 text-xs font-semibold text-ink"
                        >
                          <option value="OPERASI">OPERASI</option>
                          <option value="STANDBY">STANDBY</option>
                          <option value="PERBAIKAN">PERBAIKAN</option>
                        </select>
                      ) : (
                        <StatusBadge status={u.status} />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          aria-label={`Edit unit ${u.code}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-ink-2 hover:bg-subtle hover:text-ink"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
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
        title={editingId !== null ? 'Edit Master Unit' : 'Tambah Unit Alat Berat'}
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
              form="unit-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Unit
            </button>
          </div>
        }
      >
        <form id="unit-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Kode Unit *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                aria-label="Kode unit"
                placeholder="EX-03"
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Unit['category'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Unit *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Nama unit"
              placeholder="Excavator PC200-8"
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Brand</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Model</label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">HM Awal / Aktual</label>
              <input
                type="number"
                min={0}
                value={currentHM}
                onChange={(e) => setCurrentHM(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Status Operasi</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Unit['status'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="OPERASI">OPERASI</option>
                <option value="STANDBY">STANDBY</option>
                <option value="PERBAIKAN">PERBAIKAN</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Lokasi Site / Blok</label>
            <input
              type="text"
              value={siteLocation}
              onChange={(e) => setSiteLocation(e.target.value)}
              aria-label="Lokasi site unit"
              placeholder="Afdeling II — Blok B4"
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
