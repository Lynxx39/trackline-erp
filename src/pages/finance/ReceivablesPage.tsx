import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Banknote, Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db, recordReceivablePayment } from '../../db/database';
import type { Receivable, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatIDR, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function ReceivablesPage({ activeRole }: { activeRole: UserRole }) {
  const canLedger = canPerform(activeRole, 'FINANCE_LEDGER');
  const canPay = canPerform(activeRole, 'FINANCE_PAY');
  const receivables = useLiveQuery(() => db.receivables.orderBy('dueDate').toArray(), [], []);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<Receivable | null>(null);

  const [invoiceNo, setInvoiceNo] = useState('');
  const [clientName, setClientName] = useState('');
  const [description, setDescription] = useState('');
  const [issueDate, setIssueDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(todayISO());
  const [amount, setAmount] = useState('0');
  const [payAmount, setPayAmount] = useState('0');
  const [error, setError] = useState<string | null>(null);

  const filtered = receivables.filter((r) => {
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.invoiceNo.toLowerCase().includes(q) ||
      r.clientName.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const totalOutstanding = filtered.reduce((acc, r) => acc + Math.max(0, r.amount - r.paidAmount), 0);

  const openAdd = () => {
    setInvoiceNo(`AR-2026-${String(receivables.length + 35).padStart(3, '0')}`);
    setClientName('');
    setDescription('');
    setIssueDate(todayISO());
    const d = new Date(`${todayISO()}T00:00:00`);
    d.setDate(d.getDate() + 30);
    setDueDate(d.toISOString().slice(0, 10));
    setAmount('0');
    setAddOpen(true);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    await db.receivables.add({
      invoiceNo: invoiceNo.trim(),
      clientName: clientName.trim(),
      description: description.trim(),
      issueDate,
      dueDate,
      amount: Math.max(1, Number(amount) || 0),
      paidAmount: 0,
      status: 'BELUM_BAYAR',
    });
    setAddOpen(false);
  };

  const openPay = (r: Receivable) => {
    setPayTarget(r);
    setPayAmount(String(Math.max(0, r.amount - r.paidAmount)));
    setError(null);
  };

  const handlePay = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget?.id) return;
    setError(null);
    try {
      await recordReceivablePayment(payTarget.id, Number(payAmount));
      setPayTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat pelunasan piutang.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Sisa Piutang (Belum Tertagih)</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {formatIDR(totalOutstanding)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Dokumen Aktif</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {filtered.filter((r) => r.status !== 'LUNAS').length} Invoice Belum Lunas
          </div>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari invoice, nama klien, keterangan..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status piutang"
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
            'kontrol-piutang',
            ['No Invoice', 'Klien', 'Keterangan', 'Tgl Terbit', 'Jatuh Tempo', 'Total', 'Diterima', 'Sisa', 'Status'],
            filtered.map((r) => [
              r.invoiceNo,
              r.clientName,
              r.description,
              r.issueDate,
              r.dueDate,
              r.amount,
              r.paidAmount,
              r.amount - r.paidAmount,
              r.status,
            ])
          )
        }
        addLabel={canLedger ? 'Tambah Piutang' : undefined}
        onAdd={canLedger ? openAdd : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data piutang"
          description="Tambahkan tagihan klien agar jatuh tempo dan penerimaan cicilan/pelunasan terpantau."
          actionLabel={canLedger ? 'Tambah Piutang' : undefined}
          onAction={canLedger ? openAdd : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">No. Invoice &amp; Tgl</th>
                  <th className="px-4 py-3">Klien &amp; Keterangan</th>
                  <th className="px-4 py-3">Jatuh Tempo</th>
                  <th className="px-4 py-3 text-right">Total Tagihan</th>
                  <th className="px-4 py-3 text-right">Sisa Piutang</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => {
                  const remaining = Math.max(0, r.amount - r.paidAmount);
                  return (
                    <tr key={r.id} className="hover:bg-subtle/40">
                      <td className="px-4 py-3 whitespace-nowrap text-xs">
                        <div className="font-mono font-semibold text-ink">{r.invoiceNo}</div>
                        <div className="text-ink-2">{formatDateID(r.issueDate)}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-ink">{r.clientName}</div>
                        <div className="text-ink-2">{r.description}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-2">
                        {formatDateID(r.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {formatIDR(r.amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatIDR(remaining)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {r.status !== 'LUNAS' && (
                          canPay ? (
                            <button
                              type="button"
                              onClick={() => openPay(r)}
                              className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-xs font-medium text-white hover:bg-emerald-700"
                            >
                              <Banknote className="h-3.5 w-3.5" />
                              <span>Terima Bayar</span>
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
        title="Tambah Kontrol Piutang"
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
              form="ar-add-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Piutang
            </button>
          </div>
        }
      >
        <form id="ar-add-form" onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">No. Invoice *</label>
              <input
                type="text"
                required
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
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
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Klien / Pemberi Kerja *</label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Keterangan Tagihan *</label>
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
        title="Catat Penerimaan Piutang"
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
              form="ar-pay-form"
              className="h-9 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Simpan Penerimaan
            </button>
          </div>
        }
      >
        {payTarget && (
          <form id="ar-pay-form" onSubmit={handlePay} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}
            <div className="glass-subtle rounded-xl p-3 text-xs">
              <div className="font-mono font-semibold text-ink">
                {payTarget.invoiceNo} — {payTarget.clientName}
              </div>
              <div className="mt-1">
                Sisa Piutang: <strong>{formatIDR(payTarget.amount - payTarget.paidAmount)}</strong>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Nominal Diterima (Rp)</label>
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
