import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { Lock, Trash2 } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { addUsedPartStock, db, deleteUsedPartStock } from '../../db/database';
import type { UsedPartStock, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatIDR, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { PartThumb } from '../../components/ui/PartThumb';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function StockInventoryPage({ activeRole }: { activeRole: UserRole }) {
  const canEdit = canPerform(activeRole, 'PART_EDIT');
  const parts = useLiveQuery(() => db.parts.orderBy('name').toArray(), [], []);
  const units = useLiveQuery(() => db.units.orderBy('code').toArray(), [], []);
  const usedStocks = useLiveQuery(
    () => db.usedPartStocks.orderBy('removedDate').reverse().toArray(),
    [],
    []
  );

  const [activeTab, setActiveTab] = useState<'BARU' | 'BEKAS'>('BARU');
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Used part form
  const [partId, setPartId] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [partName, setPartName] = useState('');
  const [sourceUnitId, setSourceUnitId] = useState('');
  const [condition, setCondition] = useState<UsedPartStock['condition']>('LAYAK_PAKAI');
  const [qty, setQty] = useState('1');
  const [rackLocation, setRackLocation] = useState('BKS-01');
  const [removedDate, setRemovedDate] = useState(todayISO());
  const [notes, setNotes] = useState('');

  const q = search.trim().toLowerCase();

  const filteredNew = parts.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.partNumber.toLowerCase().includes(q) ||
      p.rackLocation.toLowerCase().includes(q)
  );

  const filteredUsed = usedStocks.filter(
    (u) =>
      !q ||
      u.partName.toLowerCase().includes(q) ||
      u.partNumber.toLowerCase().includes(q) ||
      u.sourceUnitCode.toLowerCase().includes(q)
  );

  const openAddUsed = () => {
    const firstPart = parts[0];
    setPartId(firstPart?.id ? String(firstPart.id) : '');
    setPartNumber(firstPart?.partNumber ?? '');
    setPartName(firstPart?.name ?? '');
    setSourceUnitId(units[0]?.id ? String(units[0].id) : '');
    setCondition('LAYAK_PAKAI');
    setQty('1');
    setRackLocation('BKS-01');
    setRemovedDate(todayISO());
    setNotes('');
    setDrawerOpen(true);
  };

  const handleSaveUsed = async (e: FormEvent) => {
    e.preventDefault();
    const u = units.find((item) => String(item.id) === sourceUnitId);
    if (!partName.trim() || !u) return;

    await addUsedPartStock({
      partId: partId ? Number(partId) : undefined,
      partNumber: partNumber.trim() || '-',
      partName: partName.trim(),
      sourceUnitId: u.id!,
      sourceUnitCode: u.code,
      condition,
      qty: Math.max(1, Number(qty) || 1),
      rackLocation: rackLocation.trim() || '-',
      removedDate,
      notes: notes.trim() || '-',
    });
    setDrawerOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="glass-subtle inline-flex flex-wrap gap-1 rounded-xl p-1">
        <button
          type="button"
          onClick={() => setActiveTab('BARU')}
          className={`relative z-10 h-9 rounded-lg px-4 text-sm font-medium transition-colors ${
            activeTab === 'BARU' ? 'font-semibold text-accent-ink' : 'text-ink-2 hover:text-ink'
          }`}
        >
          {activeTab === 'BARU' && (
            <motion.span
              layoutId="inventory-tab-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="glass-strong absolute inset-0 -z-10 rounded-lg"
            />
          )}
          Stok Barang Baru ({parts.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('BEKAS')}
          className={`relative z-10 h-9 rounded-lg px-4 text-sm font-medium transition-colors ${
            activeTab === 'BEKAS' ? 'font-semibold text-accent-ink' : 'text-ink-2 hover:text-ink'
          }`}
        >
          {activeTab === 'BEKAS' && (
            <motion.span
              layoutId="inventory-tab-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="glass-strong absolute inset-0 -z-10 rounded-lg"
            />
          )}
          Stok List Barang Bekas Unit ({usedStocks.length})
        </button>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          activeTab === 'BARU'
            ? 'Cari nama barang, part number, rak...'
            : 'Cari part bekas, asal unit, kondisi...'
        }
        onExportCsv={() => {
          if (activeTab === 'BARU') {
            exportToCsv(
              'stok-barang-baru',
              ['Part Number', 'Nama Barang', 'Rak', 'Stok Baru', 'Min Stok', 'Nilai Aset'],
              filteredNew.map((p) => [
                p.partNumber,
                p.name,
                p.rackLocation,
                p.stockNew,
                p.minStock,
                p.stockNew * p.price,
              ])
            );
          } else {
            exportToCsv(
              'stok-barang-bekas-unit',
              ['Part Number', 'Nama Barang', 'Asal Unit', 'Kondisi', 'Qty', 'Rak', 'Tgl Copot', 'Catatan'],
              filteredUsed.map((u) => [
                u.partNumber,
                u.partName,
                u.sourceUnitCode,
                u.condition,
                u.qty,
                u.rackLocation,
                u.removedDate,
                u.notes,
              ])
            );
          }
        }}
        addLabel={activeTab === 'BEKAS' && canEdit ? 'Catat Barang Bekas Unit' : undefined}
        onAdd={activeTab === 'BEKAS' && canEdit ? openAddUsed : undefined}
      />

      {activeTab === 'BARU' ? (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Sparepart</th>
                  <th className="px-4 py-3">Part Number</th>
                  <th className="px-4 py-3">Rak</th>
                  <th className="px-4 py-3 text-right">Stok Baru</th>
                  <th className="px-4 py-3 text-right">Stok Bekas</th>
                  <th className="px-4 py-3 text-right">Min Stok</th>
                  <th className="px-4 py-3 text-right">Nilai Aset</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredNew.map((p) => {
                  const low = p.stockNew <= p.minStock;
                  return (
                    <tr key={p.id} className="hover:bg-subtle/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <PartThumb src={p.photoDataUrl} alt={p.name} sizeClass="h-9 w-9" />
                          <span className="font-medium text-ink">{p.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{p.partNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs text-ink-2">{p.rackLocation}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {p.stockNew} {p.unitMeasure}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-ink-2 tabular-nums">
                        {p.stockUsed}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-ink-2 tabular-nums">
                        {p.minStock}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {formatIDR(p.stockNew * p.price)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={low ? 'KRITIS' : 'AMAN'} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : filteredUsed.length === 0 ? (
        <EmptyState
          title="Belum ada stok barang bekas unit"
          description="Catat komponen copotan/rekondisi dari unit alat berat agar mudah dilacak saat butuh kanibal."
          actionLabel={canEdit ? 'Catat Barang Bekas' : undefined}
          onAction={canEdit ? openAddUsed : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Barang Bekas</th>
                  <th className="px-4 py-3">Asal Unit</th>
                  <th className="px-4 py-3">Kondisi</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3">Rak &amp; Tgl Copot</th>
                  <th className="px-4 py-3">Catatan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredUsed.map((u) => (
                  <tr key={u.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{u.partName}</div>
                      <div className="font-mono text-xs text-ink-2">{u.partNumber}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                      {u.sourceUnitCode}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.condition} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {u.qty}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">
                      <div className="font-mono font-medium text-ink">{u.rackLocation}</div>
                      <div>{formatDateID(u.removedDate)}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">{u.notes}</td>
                    <td className="px-4 py-3 text-right">
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => u.id && deleteUsedPartStock(u.id)}
                          aria-label={`Hapus ${u.partName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                          <Lock className="h-3 w-3" />
                          Gudang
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
        title="Catat Barang Bekas Copotan Unit"
        description="Simpan inventaris barang bekas layak pakai, rekondisi, atau scrap."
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
              form="used-part-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Barang Bekas
            </button>
          </div>
        }
      >
        <form id="used-part-form" onSubmit={handleSaveUsed} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">
              Pilih dari Master Part (Opsional)
            </label>
            <select
              value={partId}
              onChange={(e) => {
                const val = e.target.value;
                setPartId(val);
                const found = parts.find((p) => String(p.id) === val);
                if (found) {
                  setPartNumber(found.partNumber);
                  setPartName(found.name);
                }
              }}
              className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
            >
              <option value="">-- Input manual --</option>
              {parts.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.partNumber} — {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Part Number</label>
              <input
                type="text"
                value={partNumber}
                onChange={(e) => setPartNumber(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Asal Unit *</label>
              <select
                value={sourceUnitId}
                onChange={(e) => setSourceUnitId(e.target.value)}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {units.map((u) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.code} — {u.name}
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
              value={partName}
              onChange={(e) => setPartName(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Kondisi</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as UsedPartStock['condition'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-2 text-sm"
              >
                <option value="LAYAK_PAKAI">Layak Pakai</option>
                <option value="REKONDISI">Rekondisi</option>
                <option value="SCRAP">Scrap</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Qty</label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Rak Bekas</label>
              <input
                type="text"
                value={rackLocation}
                onChange={(e) => setRackLocation(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Tanggal Copot</label>
            <input
              type="date"
              value={removedDate}
              onChange={(e) => setRemovedDate(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Catatan Kondisi</label>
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
