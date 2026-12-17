import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, FilePlus2, Lock, PackageCheck, Plus, Printer, Trash2 } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { createInvoiceFromPo, db, receivePurchaseOrder } from '../../db/database';
import type { PoLineItem, PurchaseOrder, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatIDR, printDocument, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

export function PurchaseOrdersPage({ activeRole }: { activeRole: UserRole }) {
  const { pushToast } = useToast();
  const canCreatePo = canPerform(activeRole, 'PO_CREATE');
  const canApprovePo = canPerform(activeRole, 'PO_APPROVE');
  const canReceivePo = canPerform(activeRole, 'PO_RECEIVE');
  const canIssueInvoice = canPerform(activeRole, 'PO_INVOICE_ISSUE');
  const parts = useLiveQuery(() => db.parts.orderBy('name').toArray(), [], []);
  const pos = useLiveQuery(() => db.purchaseOrders.orderBy('date').reverse().toArray(), [], []);
  const invoices = useLiveQuery(() => db.poInvoices.toArray(), [], []);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [poDrawerOpen, setPoDrawerOpen] = useState(false);
  const [invDrawerPo, setInvDrawerPo] = useState<PurchaseOrder | null>(null);

  // PO Form state
  const [poNumber, setPoNumber] = useState('');
  const [date, setDate] = useState(todayISO());
  const [supplier, setSupplier] = useState('');
  const [status, setStatus] = useState<PurchaseOrder['status']>('DIAJUKAN');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PoLineItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Invoice generation form state
  const [invNumber, setInvNumber] = useState('');
  const [invDueDate, setInvDueDate] = useState('');
  const [invNotes, setInvNotes] = useState('');

  const invoicedPoIds = new Set(invoices.map((i) => i.poId));

  const handleApprovePo = async (po: PurchaseOrder) => {
    if (!po.id) return;
    await db.purchaseOrders.update(po.id, { status: 'DISETUJUI' });
    pushToast(`PO ${po.poNumber} disetujui Finance. Gudang siap menerima barang.`, 'success');
  };

  const handleReceivePo = async (po: PurchaseOrder) => {
    if (!po.id) return;
    setError(null);
    try {
      await receivePurchaseOrder(po.id, todayISO());
      pushToast(`Barang PO ${po.poNumber} diterima Gudang. Stok sparepart bertambah.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses penerimaan PO.');
    }
  };

  const filtered = pos.filter((po) => {
    const matchStatus = statusFilter === 'ALL' || po.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      po.poNumber.toLowerCase().includes(q) ||
      po.supplier.toLowerCase().includes(q) ||
      po.items.some((i) => i.partName.toLowerCase().includes(q));
    return matchStatus && matchSearch;
  });

  const openCreatePo = () => {
    const firstPart = parts[0];
    setPoNumber(`PO-2026-${String(pos.length + 94).padStart(3, '0')}`);
    setDate(todayISO());
    setSupplier('');
    setStatus('DIAJUKAN');
    setNotes('');
    setItems(
      firstPart
        ? [
            {
              partId: firstPart.id!,
              partNumber: firstPart.partNumber,
              partName: firstPart.name,
              qty: 2,
              unitPrice: firstPart.price,
            },
          ]
        : []
    );
    setError(null);
    setPoDrawerOpen(true);
  };

  const addLineItem = () => {
    const p = parts[0];
    if (!p) return;
    setItems((prev) => [
      ...prev,
      {
        partId: p.id!,
        partNumber: p.partNumber,
        partName: p.name,
        qty: 1,
        unitPrice: p.price,
      },
    ]);
  };

  const updateLine = (idx: number, patch: Partial<PoLineItem>) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (patch.partId !== undefined) {
          const found = parts.find((p) => p.id === patch.partId);
          if (found) {
            return {
              ...item,
              partId: found.id!,
              partNumber: found.partNumber,
              partName: found.name,
              unitPrice: found.price,
            };
          }
        }
        return { ...item, ...patch };
      })
    );
  };

  const handleSavePo = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanNo = poNumber.trim();
    if (!cleanNo || !supplier.trim() || items.length === 0) {
      setError('Nomor PO, supplier, dan minimal 1 item barang wajib diisi.');
      return;
    }
    if (pos.some((p) => p.poNumber.toLowerCase() === cleanNo.toLowerCase())) {
      setError(`Nomor PO "${cleanNo}" sudah ada.`);
      return;
    }
    if (items.some((i) => !Number.isFinite(i.qty) || i.qty <= 0 || !Number.isFinite(i.unitPrice) || i.unitPrice < 0)) {
      setError('Setiap item harus memiliki qty > 0 dan harga tidak negatif.');
      return;
    }
    const total = items.reduce((acc, i) => acc + i.qty * i.unitPrice, 0);
    await db.purchaseOrders.add({
      poNumber: cleanNo,
      date,
      supplier: supplier.trim(),
      status: status === 'DRAFT' ? 'DRAFT' : 'DIAJUKAN',
      items,
      total,
      notes: notes.trim(),
    });
    setPoDrawerOpen(false);
  };

  const openInvoiceDrawer = (po: PurchaseOrder) => {
    setInvDrawerPo(po);
    setInvNumber(`INV-${po.poNumber.replace('PO-', '')}`);
    const due = new Date(`${todayISO()}T00:00:00`);
    due.setDate(due.getDate() + 14);
    setInvDueDate(due.toISOString().slice(0, 10));
    setInvNotes(`Tagihan otomatis dari ${po.poNumber}`);
    setError(null);
  };

  const handleCreateInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!invDrawerPo?.id) return;
    setError(null);
    try {
      await createInvoiceFromPo({
        poId: invDrawerPo.id,
        invoiceNumber: invNumber.trim(),
        invoiceDate: todayISO(),
        dueDate: invDueDate,
        notes: invNotes.trim(),
      });
      setInvDrawerPo(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menerbitkan invoice.');
    }
  };

  const handlePrintPo = (po: PurchaseOrder) => {
    printDocument({
      docTitle: 'Purchase Order',
      docCode: po.poNumber,
      meta: [
        { label: 'Tanggal PO', value: formatDateID(po.date) },
        { label: 'Supplier', value: po.supplier },
        { label: 'Status', value: po.status },
        { label: 'Total Nilai', value: formatIDR(po.total) },
      ],
      headers: ['Part Number', 'Nama Barang', 'Qty', 'Harga Satuan', 'Subtotal'],
      rows: po.items.map((it) => [
        it.partNumber,
        it.partName,
        it.qty,
        formatIDR(it.unitPrice),
        formatIDR(it.qty * it.unitPrice),
      ]),
      footerNote: po.notes,
    });
  };

  return (
    <div className="space-y-4">
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nomor PO, supplier, barang..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status PO"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="DRAFT">Draft</option>
            <option value="DIAJUKAN">Diajukan</option>
            <option value="DISETUJUI">Disetujui</option>
            <option value="DITERIMA">Diterima</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'rekap-po-barang',
            ['No PO', 'Tanggal', 'Supplier', 'Jumlah Item', 'Total', 'Status', 'Catatan'],
            filtered.map((po) => [
              po.poNumber,
              po.date,
              po.supplier,
              po.items.length,
              po.total,
              po.status,
              po.notes,
            ])
          )
        }
        addLabel={canCreatePo ? 'Buat PO Barang' : undefined}
        onAdd={canCreatePo ? openCreatePo : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada Purchase Order"
          description="Buat PO pembelian sparepart baru dan terbitkan invoice PO-nya langsung ke Kontrol Hutang."
          actionLabel={canCreatePo ? 'Buat PO Barang' : undefined}
          onAction={canCreatePo ? openCreatePo : undefined}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((po) => {
            const hasInvoice = po.id !== undefined && invoicedPoIds.has(po.id);
            return (
              <div
                key={po.id}
                className="glass-panel rounded-2xl p-4"
              >
                <div className="flex flex-col gap-3 border-b border-line pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-ink">
                        {po.poNumber}
                      </span>
                      <StatusBadge status={po.status} />
                      {hasInvoice && (
                        <StatusBadge status="DISETUJUI" label="Sudah Ada Invoice" tone="accent" />
                      )}
                    </div>
                    <div className="mt-1 text-xs text-ink-2">
                      Supplier: <strong className="text-ink">{po.supplier}</strong> ·{' '}
                      {formatDateID(po.date)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="mr-2 font-mono text-base font-semibold text-ink tabular-nums">
                      {formatIDR(po.total)}
                    </div>
                    <button
                      type="button"
                      onClick={() => handlePrintPo(po)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-subtle"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Cetak PO</span>
                    </button>
                    {po.status === 'DRAFT' && po.id && canCreatePo && (
                      <button
                        type="button"
                        onClick={async () => {
                          await db.purchaseOrders.update(po.id!, { status: 'DIAJUKAN' });
                          pushToast(`PO ${po.poNumber} diajukan ke Finance.`, 'info');
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-subtle px-3 text-xs font-semibold text-ink hover:border-accent"
                      >
                        <span>Ajukan ke Finance</span>
                      </button>
                    )}
                    {po.status === 'DIAJUKAN' && po.id && (
                      canApprovePo ? (
                        <button
                          type="button"
                          onClick={() => handleApprovePo(po)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Setujui PO</span>
                        </button>
                      ) : (
                        <span className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-subtle px-2.5 text-[11px] font-medium text-ink-3">
                          <Lock className="h-3 w-3" />
                          Menunggu Finance
                        </span>
                      )
                    )}
                    {po.status === 'DISETUJUI' && po.id && (
                      canReceivePo ? (
                        <button
                          type="button"
                          onClick={() => handleReceivePo(po)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          <span>Terima Barang</span>
                        </button>
                      ) : (
                        <span className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-subtle px-2.5 text-[11px] font-medium text-ink-3">
                          <Lock className="h-3 w-3" />
                          Menunggu Gudang
                        </span>
                      )
                    )}
                    {!hasInvoice && canIssueInvoice && (po.status === 'DISETUJUI' || po.status === 'DITERIMA') && (
                      <button
                        type="button"
                        onClick={() => openInvoiceDrawer(po)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-[#121417] hover:bg-accent-hover"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" />
                        <span>Terbitkan Invoice</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead>
                      <tr className="text-ink-3">
                        <th className="py-1 pr-3">Part Number</th>
                        <th className="py-1 pr-3">Nama Barang</th>
                        <th className="py-1 pr-3 text-right">Qty</th>
                        <th className="py-1 pr-3 text-right">Harga</th>
                        <th className="py-1 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {po.items.map((it, i) => (
                        <tr key={`${po.id}-${i}`}>
                          <td className="py-1.5 pr-3 font-mono text-ink-2">{it.partNumber}</td>
                          <td className="py-1.5 pr-3 font-medium text-ink">{it.partName}</td>
                          <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{it.qty}</td>
                          <td className="py-1.5 pr-3 text-right font-mono tabular-nums">
                            {formatIDR(it.unitPrice)}
                          </td>
                          <td className="py-1.5 text-right font-mono font-semibold tabular-nums">
                            {formatIDR(it.qty * it.unitPrice)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Drawer Buat PO */}
      <Drawer
        open={poDrawerOpen}
        onClose={() => setPoDrawerOpen(false)}
        title="Buat Purchase Order (PO) Barang"
        widthClass="max-w-2xl"
        footer={
          <div className="flex items-center justify-between">
            <div className="font-mono text-sm font-semibold text-ink">
              Total: {formatIDR(items.reduce((acc, i) => acc + i.qty * i.unitPrice, 0))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPoDrawerOpen(false)}
                className="h-9 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink-2"
              >
                Batal
              </button>
              <button
                type="submit"
                form="po-form"
                className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
              >
                Simpan PO
              </button>
            </div>
          </div>
        }
      >
        <form id="po-form" onSubmit={handleSavePo} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Nomor PO</label>
              <input
                type="text"
                required
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Tanggal</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PurchaseOrder['status'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="DRAFT">Draft</option>
                <option value="DIAJUKAN">Diajukan</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Supplier *</label>
            <input
              type="text"
              required
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              aria-label="Nama supplier"
              placeholder="PT United Tractors Parts"
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Item Barang</span>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex items-center gap-1 rounded-md border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-ink hover:bg-subtle"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Baris</span>
              </button>
            </div>
            {items.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 items-center gap-2 rounded-lg border border-line bg-canvas p-2.5"
              >
                <select
                  value={item.partId}
                  onChange={(e) => updateLine(idx, { partId: Number(e.target.value) })}
                  className="col-span-12 h-9 rounded-md border border-line bg-surface px-2 text-xs sm:col-span-6"
                >
                  {parts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.partNumber} — {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={item.qty}
                  onChange={(e) => updateLine(idx, { qty: Math.max(1, Number(e.target.value)) })}
                  className="col-span-4 h-9 rounded-md border border-line bg-surface px-2 font-mono text-xs sm:col-span-2"
                />
                <input
                  type="number"
                  min={0}
                  value={item.unitPrice}
                  onChange={(e) =>
                    updateLine(idx, { unitPrice: Math.max(0, Number(e.target.value)) })
                  }
                  className="col-span-6 h-9 rounded-md border border-line bg-surface px-2 font-mono text-xs sm:col-span-3"
                />
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Hapus item"
                  className="col-span-2 flex h-9 items-center justify-center rounded-md border border-line bg-surface text-rose-600 dark:text-rose-400 sm:col-span-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Catatan PO</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>
        </form>
      </Drawer>

      {/* Drawer Terbitkan Invoice PO */}
      <Drawer
        open={invDrawerPo !== null}
        onClose={() => setInvDrawerPo(null)}
        title="Terbitkan Invoice PO Barang"
        description="Otomatis masuk ke List Invoice PO & Form Kontrol Hutang."
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setInvDrawerPo(null)}
              className="h-9 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink-2"
            >
              Batal
            </button>
            <button
              type="submit"
              form="po-inv-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan &amp; Sinkron ke Hutang
            </button>
          </div>
        }
      >
        {invDrawerPo && (
          <form id="po-inv-form" onSubmit={handleCreateInvoice} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}
            <div className="glass-subtle rounded-xl p-3 text-xs">
              <div>
                PO: <strong className="font-mono">{invDrawerPo.poNumber}</strong> ·{' '}
                {invDrawerPo.supplier}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-ink">
                Nilai Tagihan: {formatIDR(invDrawerPo.total)}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Nomor Invoice Supplier</label>
              <input
                type="text"
                required
                value={invNumber}
                onChange={(e) => setInvNumber(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Jatuh Tempo</label>
              <input
                type="date"
                required
                value={invDueDate}
                onChange={(e) => setInvDueDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Catatan</label>
              <textarea
                rows={2}
                value={invNotes}
                onChange={(e) => setInvNotes(e.target.value)}
                className="w-full rounded-lg border border-line p-3 text-sm"
              />
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
