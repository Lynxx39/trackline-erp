import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Edit3, ImagePlus, Lock, Trash2 } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db, deletePartSafely } from '../../db/database';
import type { Part, UserRole } from '../../db/types';
import { compressImageFile, exportToCsv, formatIDR, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { PartThumb } from '../../components/ui/PartThumb';
import { StatusBadge } from '../../components/ui/StatusBadge';

const CATEGORIES = ['Filter', 'Hidrolik', 'Seal & Gasket', 'Undercarriage', 'Engine', 'Elektrik', 'Lainnya'];

interface PartFormState {
  partNumber: string;
  name: string;
  category: string;
  unitMeasure: string;
  price: string;
  stockNew: string;
  minStock: string;
  rackLocation: string;
  photoDataUrl: string;
}

const EMPTY_FORM: PartFormState = {
  partNumber: '',
  name: '',
  category: 'Filter',
  unitMeasure: 'PCS',
  price: '0',
  stockNew: '0',
  minStock: '2',
  rackLocation: 'RAK-A1',
  photoDataUrl: '',
};

export function PartsPage({ activeRole }: { activeRole: UserRole }) {
  const canEdit = canPerform(activeRole, 'PART_EDIT');
  const parts = useLiveQuery(() => db.parts.orderBy('name').toArray(), [], []);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PartFormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = parts.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.partNumber.toLowerCase().includes(q) ||
      p.rackLocation.toLowerCase().includes(q);
    const matchCat = categoryFilter === 'ALL' || p.category === categoryFilter;
    return matchSearch && matchCat;
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setDrawerOpen(true);
  };

  const openEdit = (part: Part) => {
    setEditingId(part.id ?? null);
    setForm({
      partNumber: part.partNumber,
      name: part.name,
      category: part.category,
      unitMeasure: part.unitMeasure,
      price: String(part.price),
      stockNew: String(part.stockNew),
      minStock: String(part.minStock),
      rackLocation: part.rackLocation,
      photoDataUrl: part.photoDataUrl,
    });
    setError(null);
    setDrawerOpen(true);
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageFile(file, 480);
      setForm((prev) => ({ ...prev, photoDataUrl: dataUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto part.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const pn = form.partNumber.trim();
    const name = form.name.trim();
    const price = Number(form.price);
    const stockNew = Number(form.stockNew);
    const minStock = Number(form.minStock);

    if (!pn || !name) {
      setError('Part number dan nama barang wajib diisi.');
      return;
    }
    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(stockNew) || stockNew < 0) {
      setError('Harga dan stok tidak boleh bernilai negatif.');
      return;
    }
    const duplicate = parts.find(
      (p) => p.partNumber.trim().toLowerCase() === pn.toLowerCase() && p.id !== editingId
    );
    if (duplicate) {
      setError(`Part number "${pn}" sudah terdaftar (${duplicate.name}).`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        partNumber: pn,
        name,
        category: form.category,
        unitMeasure: form.unitMeasure.trim() || 'PCS',
        price,
        stockNew,
        minStock: Number.isFinite(minStock) && minStock >= 0 ? minStock : 0,
        rackLocation: form.rackLocation.trim() || '-',
        photoDataUrl: form.photoDataUrl,
        updatedAt: todayISO(),
      };

      if (editingId !== null) {
        await db.parts.update(editingId, payload);
      } else {
        await db.parts.add({ ...payload, stockUsed: 0 });
      }
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data part.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (part: Part) => {
    if (!part.id || !canEdit) return;
    if (!window.confirm(`Hapus master part "${part.name}" (${part.partNumber})?`)) return;
    setPageError(null);
    try {
      await deletePartSafely(part.id);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Gagal menghapus master part.');
    }
  };

  return (
    <div className="space-y-4">
      {!canEdit && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-ink-2">
          <Lock className="h-3.5 w-3.5 text-accent" />
          <span>Mode baca saja — perubahan master part khusus role Gudang / Owner.</span>
        </div>
      )}
      {pageError && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-400">
          {pageError}
        </div>
      )}
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama barang, part number, rak..."
        filters={
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori part"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm text-ink md:h-9"
          >
            <option value="ALL">Semua Kategori</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'master-data-part',
            ['Part Number', 'Nama Barang', 'Kategori', 'Satuan', 'Harga', 'Stok Baru', 'Min Stok', 'Rak'],
            filtered.map((p) => [
              p.partNumber,
              p.name,
              p.category,
              p.unitMeasure,
              p.price,
              p.stockNew,
              p.minStock,
              p.rackLocation,
            ])
          )
        }
        addLabel={canEdit ? 'Tambah Part' : undefined}
        onAdd={canEdit ? openCreate : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data part"
          description="Tambahkan sparepart beserta part number dan fotonya agar siap dilacak di mutasi gudang."
          actionLabel={canEdit ? 'Tambah Part' : undefined}
          onAction={canEdit ? openCreate : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Part &amp; Foto</th>
                  <th className="px-4 py-3">Part Number</th>
                  <th className="px-4 py-3">Kategori / Rak</th>
                  <th className="px-4 py-3 text-right">Harga Satuan</th>
                  <th className="px-4 py-3 text-right">Stok Baru</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((part) => {
                  const isLow = part.stockNew <= part.minStock;
                  return (
                    <tr key={part.id} className="hover:bg-subtle/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <PartThumb src={part.photoDataUrl} alt={part.name} />
                          <div className="min-w-0">
                            <div className="font-medium text-ink">{part.name}</div>
                            <div className="text-xs text-ink-2">Satuan: {part.unitMeasure}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-medium text-ink">
                        {part.partNumber}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-2">
                        <div className="font-medium text-ink">{part.category}</div>
                        <div className="font-mono">{part.rackLocation}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-ink tabular-nums">
                        {formatIDR(part.price)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-ink tabular-nums">
                        {part.stockNew}{' '}
                        <span className="text-xs font-normal text-ink-3">
                          / min {part.minStock}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={isLow ? 'KRITIS' : 'AMAN'} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canEdit ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(part)}
                              aria-label={`Edit ${part.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-ink-2 hover:bg-subtle hover:text-ink"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(part)}
                              aria-label={`Hapus ${part.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                            <Lock className="h-3 w-3" />
                            Gudang
                          </span>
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
        title={editingId !== null ? 'Edit Data Sparepart' : 'Tambah Sparepart Baru'}
        description="Simpan nama barang, part number, lokasi rak, dan foto identifikasi part."
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="h-9 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink-2 hover:bg-subtle"
            >
              Batal
            </button>
            <button
              type="submit"
              form="part-form"
              disabled={saving}
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Part'}
            </button>
          </div>
        }
      >
        <form id="part-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-2">Foto Part</label>
            <div className="flex items-center gap-4">
              <PartThumb src={form.photoDataUrl} alt={form.name || 'Preview part'} sizeClass="h-16 w-16" />
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-subtle px-3 py-2 text-xs font-medium text-ink hover:bg-subtle">
                <ImagePlus className="h-4 w-4 text-accent" />
                <span>Upload Foto (Otomatis Kompres WebP)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">
                Part Number *
              </label>
              <input
                type="text"
                required
                value={form.partNumber}
                onChange={(e) => setForm({ ...form, partNumber: e.target.value })}
                placeholder="6736-51-5142"
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Kategori</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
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
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Barang *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Filter Oli Mesin Komatsu"
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Satuan</label>
              <input
                type="text"
                value={form.unitMeasure}
                onChange={(e) => setForm({ ...form, unitMeasure: e.target.value })}
                placeholder="PCS / SET"
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Lokasi Rak</label>
              <input
                type="text"
                value={form.rackLocation}
                onChange={(e) => setForm({ ...form, rackLocation: e.target.value })}
                placeholder="RAK-A1"
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-xs font-medium text-ink-2">Harga (Rp)</label>
              <input
                type="number"
                min={0}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Stok Awal Baru</label>
              <input
                type="number"
                min={0}
                value={form.stockNew}
                onChange={(e) => setForm({ ...form, stockNew: e.target.value })}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Stok Minimal</label>
              <input
                type="number"
                min={0}
                value={form.minStock}
                onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
