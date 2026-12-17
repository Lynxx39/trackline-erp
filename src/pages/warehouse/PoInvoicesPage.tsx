import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { exportToCsv, formatDateID, formatIDR } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { PageId } from '../../config/navigation';

export function PoInvoicesPage({ onNavigate }: { onNavigate: (id: PageId) => void }) {
  const invoices = useLiveQuery(() => db.poInvoices.orderBy('invoiceDate').reverse().toArray(), [], []);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = invoices.filter((inv) => {
    const matchStatus = statusFilter === 'ALL' || inv.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      inv.invoiceNumber.toLowerCase().includes(q) ||
      inv.poNumber.toLowerCase().includes(q) ||
      inv.supplier.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const totalAmount = filtered.reduce((acc, i) => acc + i.amount, 0);
  const totalUnpaid = filtered.reduce((acc, i) => acc + Math.max(0, i.amount - i.paidAmount), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Invoice PO</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {formatIDR(totalAmount)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Sisa Belum Dibayar</div>
          <div className="mt-1 font-mono text-lg font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
            {formatIDR(totalUnpaid)}
          </div>
        </div>
        <div className="flex items-center justify-between glass-panel rounded-2xl p-4">
          <div>
            <div className="text-xs text-ink-2">Pembayaran Tagihan</div>
            <div className="mt-1 text-xs font-medium text-ink">
              Sinkron otomatis ke Kontrol Hutang
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('payables')}
            className="h-9 shrink-0 rounded-xl border border-line bg-subtle px-3 text-xs font-medium text-ink hover:border-accent"
          >
            Buka Hutang
          </button>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nomor invoice, nomor PO, supplier..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status invoice"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="BELUM_BAYAR">Belum Bayar</option>
            <option value="SEBAGIAN">Sebagian</option>
            <option value="LUNAS">Lunas</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'list-invoice-po',
            ['No Invoice', 'No PO', 'Supplier', 'Tgl Invoice', 'Jatuh Tempo', 'Nilai', 'Dibayar', 'Sisa', 'Status'],
            filtered.map((i) => [
              i.invoiceNumber,
              i.poNumber,
              i.supplier,
              i.invoiceDate,
              i.dueDate,
              i.amount,
              i.paidAmount,
              i.amount - i.paidAmount,
              i.status,
            ])
          )
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada Invoice PO"
          description="Terbitkan invoice dari menu PO Barang agar tagihan tercatat dan masuk ke Kontrol Hutang."
          actionLabel="Buka PO Barang"
          onAction={() => onNavigate('purchase-orders')}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">No. Invoice</th>
                  <th className="px-4 py-3">No. PO</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Tgl / Jatuh Tempo</th>
                  <th className="px-4 py-3 text-right">Tagihan</th>
                  <th className="px-4 py-3 text-right">Terbayar</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-2">{inv.poNumber}</td>
                    <td className="px-4 py-3 font-medium text-ink">{inv.supplier}</td>
                    <td className="px-4 py-3 text-xs text-ink-2">
                      <div>{formatDateID(inv.invoiceDate)}</div>
                      <div>JT: {formatDateID(inv.dueDate)}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatIDR(inv.amount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-ink-2 tabular-nums">
                      {formatIDR(inv.paidAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inv.status} />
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
