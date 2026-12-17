import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { exportToCsv, formatDateID, formatIDR, formatNumber } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function PartHistoryPage() {
  const units = useLiveQuery(() => db.units.toArray(), [], []);
  const movements = useLiveQuery(
    () => db.stockMovements.where('type').equals('OUT').reverse().sortBy('date'),
    [],
    []
  );

  const [selectedUnitId, setSelectedUnitId] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const unitHistory = movements.filter((m) => {
    if (!m.unitId) return false;
    const matchUnit = selectedUnitId === 'ALL' || String(m.unitId) === selectedUnitId;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      m.partName.toLowerCase().includes(q) ||
      m.partNumber.toLowerCase().includes(q) ||
      (m.unitCode ?? '').toLowerCase().includes(q) ||
      (m.mechanic ?? '').toLowerCase().includes(q);
    return matchUnit && matchSearch;
  });

  const totalCost = unitHistory.reduce((acc, m) => acc + m.qty * m.unitPrice, 0);
  const totalQty = unitHistory.reduce((acc, m) => acc + m.qty, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Pemasangan Terfilter</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {unitHistory.length} Transaksi ({formatNumber(totalQty)} item)
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Estimasi Biaya Sparepart Unit</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {formatIDR(totalCost)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Unit Terpantau</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {selectedUnitId === 'ALL'
              ? `${units.length} Unit Armada`
              : units.find((u) => String(u.id) === selectedUnitId)?.code ?? '-'}
          </div>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari part, unit, mekanik..."
        filters={
          <select
            value={selectedUnitId}
            onChange={(e) => setSelectedUnitId(e.target.value)}
            aria-label="Filter berdasarkan unit"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm text-ink md:h-9"
          >
            <option value="ALL">Semua Unit</option>
            {units.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {u.code} — {u.name}
              </option>
            ))}
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'history-part-unit',
            ['Tanggal', 'Unit', 'HM Pasang', 'Part Number', 'Nama Part', 'Kondisi', 'Qty', 'Nilai', 'Mekanik', 'Catatan'],
            unitHistory.map((m) => [
              m.date,
              m.unitCode ?? '-',
              m.hmAtInstall ?? '',
              m.partNumber,
              m.partName,
              m.condition,
              m.qty,
              m.qty * m.unitPrice,
              m.mechanic ?? '-',
              m.notes,
            ])
          )
        }
      />

      {unitHistory.length === 0 ? (
        <EmptyState
          title="Belum ada history pemakaian part"
          description="Catat pengeluaran barang ke unit melalui menu Barang Masuk & Keluar untuk mengisi riwayat otomatis di sini."
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Unit &amp; HM</th>
                  <th className="px-4 py-3">Sparepart</th>
                  <th className="px-4 py-3">Kondisi</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Biaya</th>
                  <th className="px-4 py-3">Mekanik &amp; Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {unitHistory.map((m) => (
                  <tr key={m.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-2">
                      {formatDateID(m.date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-ink">
                        {m.unitCode}
                      </div>
                      <div className="font-mono text-[11px] text-ink-2">
                        {m.hmAtInstall ? `HM ${formatNumber(m.hmAtInstall)}` : '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{m.partName}</div>
                      <div className="font-mono text-xs text-ink-2">{m.partNumber}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={m.condition}
                        tone={m.condition === 'BARU' ? 'info' : 'warning'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {m.qty}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-ink tabular-nums">
                      {formatIDR(m.qty * m.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">
                      <div className="font-medium text-ink">{m.mechanic || '-'}</div>
                      <div className="truncate max-w-xs">{m.notes}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
