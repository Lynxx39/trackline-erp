import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db, recordStockMovement } from '../../db/database';
import type { UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatIDR, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function StockMovementsPage({ activeRole }: { activeRole: UserRole }) {
  const canMutate = canPerform(activeRole, 'STOCK_MUTATE');
  const parts = useLiveQuery(() => db.parts.orderBy('name').toArray(), [], []);
  const units = useLiveQuery(() => db.units.orderBy('code').toArray(), [], []);
  const movements = useLiveQuery(
    () => db.stockMovements.orderBy('date').reverse().toArray(),
    [],
    []
  );

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [type, setType] = useState<'IN' | 'OUT'>('OUT');
  const [condition, setCondition] = useState<'BARU' | 'BEKAS'>('BARU');
  const [partId, setPartId] = useState<string>('');
  const [qty, setQty] = useState('1');
  const [unitId, setUnitId] = useState<string>('');
  const [hmAtInstall, setHmAtInstall] = useState('');
  const [mechanic, setMechanic] = useState('');
  const [refNumber, setRefNumber] = useState('');
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = movements.filter((m) => {
    const matchType = typeFilter === 'ALL' || m.type === typeFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      m.partName.toLowerCase().includes(q) ||
      m.partNumber.toLowerCase().includes(q) ||
      m.refNumber.toLowerCase().includes(q) ||
      (m.unitCode ?? '').toLowerCase().includes(q);
    return matchType && matchSearch;
  });

  const openDrawer = () => {
    setError(null);
    setPartId(parts[0]?.id ? String(parts[0].id) : '');
    setUnitId(units[0]?.id ? String(units[0].id) : '');
    setHmAtInstall(units[0] ? String(units[0].currentHM) : '');
    setQty('1');
    setDate(todayISO());
    setRefNumber(type === 'IN' ? `IN-${Date.now().toString().slice(-4)}` : `WO-${Date.now().toString().slice(-4)}`);
    setNotes('');
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!partId) {
      setError('Pilih sparepart terlebih dahulu.');
      return;
    }
    const qtyNum = Number(qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setError('Jumlah barang harus lebih dari 0.');
      return;
    }
    setSaving(true);
    try {
      await recordStockMovement({
        date,
        type,
        condition,
        partId: Number(partId),
        qty: qtyNum,
        unitId: type === 'OUT' && unitId ? Number(unitId) : undefined,
        hmAtInstall: type === 'OUT' && hmAtInstall ? Number(hmAtInstall) : undefined,
        mechanic: type === 'OUT' ? mechanic.trim() : undefined,
        refNumber: refNumber.trim() || '-',
        notes: notes.trim() || '-',
      });
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses mutasi stok.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {!canMutate && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-ink-2">
          <Lock className="h-3.5 w-3.5 text-accent" />
          <span>Mode baca saja — catat barang masuk/keluar khusus role Gudang / Owner.</span>
        </div>
      )}
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari barang, nomor referensi, unit..."
        filters={
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'IN' | 'OUT')}
            aria-label="Filter tipe mutasi"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm text-ink md:h-9"
          >
            <option value="ALL">Semua Mutasi (Masuk &amp; Keluar)</option>
            <option value="IN">Barang Masuk (IN)</option>
            <option value="OUT">Barang Keluar (OUT)</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'mutasi-barang-masuk-keluar',
            ['Tanggal', 'Tipe', 'Kondisi', 'Part Number', 'Nama Barang', 'Qty', 'Nilai', 'Unit', 'Referensi', 'Catatan'],
            filtered.map((m) => [
              m.date,
              m.type,
              m.condition,
              m.partNumber,
              m.partName,
              m.qty,
              m.qty * m.unitPrice,
              m.unitCode ?? '-',
              m.refNumber,
              m.notes,
            ])
          )
        }
        addLabel={canMutate ? 'Catat Masuk / Keluar' : undefined}
        onAdd={canMutate ? openDrawer : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada transaksi barang masuk/keluar"
          description="Setiap transaksi akan otomatis memperbarui stok gudang dan mengisi history pemakaian per unit."
          actionLabel={canMutate ? 'Catat Mutasi' : undefined}
          onAction={canMutate ? openDrawer : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Arah</th>
                  <th className="px-4 py-3">Barang</th>
                  <th className="px-4 py-3">Referensi / Unit</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Total Nilai</th>
                  <th className="px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-2">
                      {formatDateID(m.date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={m.type} label={m.type === 'IN' ? 'MASUK' : 'KELUAR'} />
                        <StatusBadge status={m.condition} tone="neutral" />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{m.partName}</div>
                      <div className="font-mono text-xs text-ink-2">{m.partNumber}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-mono font-semibold text-ink">{m.refNumber}</div>
                      <div className="text-ink-2">
                        {m.unitCode ? `Unit ${m.unitCode} (${m.mechanic || '-'})` : 'Gudang Umum'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums">
                      {m.type === 'IN' ? '+' : '-'}
                      {m.qty}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-ink tabular-nums">
                      {formatIDR(m.qty * m.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">{m.notes}</td>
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
        title="Catat Barang Masuk / Keluar"
        description="Saldo stok sparepart akan bertambah atau berkurang secara otomatis."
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
              form="movement-form"
              disabled={saving}
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              {saving ? 'Memproses...' : 'Simpan Mutasi'}
            </button>
          </div>
        }
      >
        <form id="movement-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Jenis Transaksi</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'IN' | 'OUT')}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="OUT">Barang Keluar (OUT)</option>
                <option value="IN">Barang Masuk (IN)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Kondisi Stok</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as 'BARU' | 'BEKAS')}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="BARU">Stok Baru</option>
                <option value="BEKAS">Stok Bekas</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Sparepart *</label>
            <select
              value={partId}
              onChange={(e) => setPartId(e.target.value)}
              className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
            >
              {parts.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.partNumber} — {p.name} (Baru: {p.stockNew}, Bekas: {p.stockUsed})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Jumlah *</label>
              <input
                type="number"
                min={1}
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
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

          {type === 'OUT' && (
            <div className="space-y-3 glass-subtle rounded-xl p-3">
              <div className="text-xs font-semibold text-ink">
                Alokasi Pemakaian Unit (Otomatis Masuk History Part Unit)
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-ink-2">Unit Tujuan</label>
                  <select
                    value={unitId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setUnitId(val);
                      const u = units.find((item) => String(item.id) === val);
                      if (u) setHmAtInstall(String(u.currentHM));
                    }}
                    className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
                  >
                    <option value="">-- Tidak spesifik unit --</option>
                    {units.map((u) => (
                      <option key={u.id} value={String(u.id)}>
                        {u.code} — {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-ink-2">HM Saat Pasang</label>
                  <input
                    type="number"
                    min={0}
                    value={hmAtInstall}
                    onChange={(e) => setHmAtInstall(e.target.value)}
                    className="h-10 w-full rounded-lg border border-line bg-surface px-3 font-mono text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-ink-2">Nama Mekanik</label>
                <input
                  type="text"
                  value={mechanic}
                  onChange={(e) => setMechanic(e.target.value)}
                  aria-label="Nama mekanik"
                  placeholder="Rizky Pratama"
                  className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nomor Referensi (PO / WO)</label>
            <input
              type="text"
              value={refNumber}
              onChange={(e) => setRefNumber(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Catatan</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              aria-label="Catatan mutasi barang"
              placeholder="Detail penerimaan atau keluhan penggantian..."
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
