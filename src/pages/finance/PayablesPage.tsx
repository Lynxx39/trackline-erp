import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Banknote, Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db, recordPayablePayment } from '../../db/database';
import type { Payable, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatIDR, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function PayablesPage({ activeRole }: { activeRole: UserRole }) {
  const canLedger = canPerform(activeRole, 'FINANCE_LEDGER');
  const canPay = canPerform(activeRole, 'FINANCE_PAY');
  const payables = useLiveQuery(() => db.payables.orderBy('dueDate').toArray(), [], []);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<Payable | null>(null);

  const [refNo, setRefNo] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [description, setDescription] = useState('');
  const [issueDate, setIssueDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(todayISO());
  const [amount, setAmount] = useState('0');
  const [payAmount, setPayAmount] = useState('0');
  const [error, setError] = useState<string | null>(null);

  const filtered = payables.filter((p) => {
    const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.refNo.toLowerCase().includes(q) ||
      p.vendorName.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const totalOutstanding = filtered.reduce((acc, p) => acc + Math.max(0, p.amount - p.paidAmount), 0);

  const openAdd = () => {
    setRefNo(`AP-2026-${String(payables.length + 20).padStart(3, '0')}`);
    setVendorName('');
    setDescription('');
    setIssueDate(todayISO());
    const d = new Date(`${todayISO()}T00:00:00`);
    d.setDate(d.getDate() + 14);
    setDueDate(d.toISOString().slice(0, 10));
    setAmount('0');
    setAddOpen(true);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    await db.payables.add({
      refNo: refNo.trim(),
      vendorName: vendorName.trim(),
      description: description.trim(),
      issueDate,
      dueDate,
      amount: Math.max(1, Number(amount) || 0),
      paidAmount: 0,
      status: 'BELUM_BAYAR',
    });
    setAddOpen(false);
  };

  const openPay = (p: Payable) => {
    setPayTarget(p);
    setPayAmount(String(Math.max(0, p.amount - p.paidAmount)));
    setError(null);
  };

  const handlePay = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget?.id) return;
    setError(null);
    try {
      await recordPayablePayment(payTarget.id, Number(payAmount));
      setPayTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran hutang.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Sisa Hutang (Kewajiban Vendor)</div>
          <div className="mt-1 font-mono text-lg font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
            {formatIDR(totalOutstanding)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Sinkronisasi PO</div>
          <div className="mt-1 text-xs font-medium text-ink">
            Setiap pembayaran di sini otomatis memperbarui status List Invoice PO terkait.
          </div>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari referensi, vendor, keterangan..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status hutang"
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
            'kontrol-hutang',
            ['Referensi', 'Vendor', 'Keterangan', 'Tgl Terbit', 'Jatuh Tempo', 'Total', 'Dibayar', 'Sisa', 'Status'],
            filtered.map((p) => [
              p.refNo,
              p.vendorName,
              p.description,
              p.issueDate,
              p.dueDate,
              p.amount,
              p.paidAmount,
              p.amount - p.paidAmount,
              p.status,
            ])
          )
        }
        addLabel={canLedger ? 'Tambah Hutang' : undefined}
        onAdd={canLedger ? openAdd : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data hutang"
          description="Tambahkan kewajiban vendor manual atau terbitkan Invoice dari PO Barang."
          actionLabel={canLedger ? 'Tambah Hutang' : undefined}
          onAction={canLedger ? openAdd : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Referensi &amp; Tgl</th>
                  <th className="px-4 py-3">Vendor &amp; Keterangan</th>
                  <th className="px-4 py-3">Jatuh Tempo</th>
                  <th className="px-4 py-3 text-right">Total Tagihan</th>
                  <th className="px-4 py-3 text-right">Sisa Hutang</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((p) => {
                  const remaining = Math.max(0, p.amount - p.paidAmount);
                  return (
                    <tr key={p.id} className="hover:bg-subtle/40">
                      <td className="px-4 py-3 whitespace-nowrap text-xs">
                        <div className="font-mono font-semibold text-ink">{p.refNo}</div>
                        <div className="text-ink-2">{formatDateID(p.issueDate)}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-ink">{p.vendorName}</div>
                        <div className="text-ink-2">{p.description}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-2">
                        {formatDateID(p.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {formatIDR(p.amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatIDR(remaining)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {p.status !== 'LUNAS' && (
                          canPay ? (
                            <button
                              type="button"
                              onClick={() => openPay(p)}
                              className="inline-flex h-8 items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-semibold text-[#121417] hover:bg-accent-hover"
                            >
                              <Banknote className="h-3.5 w-3.5" />
                              <span>Bayar</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                              <Lock className="h-3 w-3" />
                              Finance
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
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Tambah Kontrol Hutang"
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
              form="ap-add-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Hutang
            </button>
          </div>
        }
      >
        <form id="ap-add-form" onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">No. Referensi *</label>
              <input
                type="text"
                required
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Nominal (Rp) *</label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Vendor / Supplier *</label>
            <input
              type="text"
              required
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Keterangan *</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Tanggal Terbit</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Jatuh Tempo</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>
        </form>
      </Drawer>

      <Drawer
        open={payTarget !== null}
        onClose={() => setPayTarget(null)}
        title="Catat Pembayaran Hutang"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPayTarget(null)}
              className="h-9 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink-2"
            >
              Batal
            </button>
            <button
              type="submit"
              form="ap-pay-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Pembayaran
            </button>
          </div>
        }
      >
        {payTarget && (
          <form id="ap-pay-form" onSubmit={handlePay} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}
            <div className="glass-subtle rounded-xl p-3 text-xs">
              <div className="font-mono font-semibold text-ink">
                {payTarget.refNo} — {payTarget.vendorName}
              </div>
              <div className="mt-1">
                Sisa Hutang: <strong>{formatIDR(payTarget.amount - payTarget.paidAmount)}</strong>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Nominal Dibayar (Rp)</label>
              <input
                type="number"
                min={1}
                max={payTarget.amount - payTarget.paidAmount}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
