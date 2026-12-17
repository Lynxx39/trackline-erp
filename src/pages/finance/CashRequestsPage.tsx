import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Lock, Printer, X } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db } from '../../db/database';
import type { CashRequest, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatIDR, printDocument, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

const CATEGORIES: CashRequest['category'][] = [
  'Operasional Lapangan',
  'Pembelian Part',
  'BBM & Pelumas',
  'Perbaikan Unit',
  'Konsumsi & Umum',
];

export function CashRequestsPage({ activeRole }: { activeRole: UserRole }) {
  const { pushToast } = useToast();
  const canApprove = canPerform(activeRole, 'CR_APPROVE');
  const requests = useLiveQuery(() => db.cashRequests.orderBy('date').reverse().toArray(), [], []);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [crNumber, setCrNumber] = useState('');
  const [date, setDate] = useState(todayISO());
  const [requester, setRequester] = useState('');
  const [division, setDivision] = useState('Workshop');
  const [category, setCategory] = useState<CashRequest['category']>('Operasional Lapangan');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('0');

  const filtered = requests.filter((c) => {
    const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      c.crNumber.toLowerCase().includes(q) ||
      c.requester.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openDrawer = () => {
    setCrNumber(`CR-2026-${String(requests.length + 54).padStart(3, '0')}`);
    setDate(todayISO());
    setRequester('');
    setDivision('Workshop');
    setCategory('Operasional Lapangan');
    setDescription('');
    setAmount('0');
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await db.cashRequests.add({
      crNumber: crNumber.trim(),
      date,
      requester: requester.trim(),
      division: division.trim(),
      category,
      description: description.trim(),
      amount: Math.max(0, Number(amount) || 0),
      status: 'PENDING',
    });
    setDrawerOpen(false);
  };

  const handlePrint = (c: CashRequest) => {
    printDocument({
      docTitle: 'Cash Request',
      docCode: c.crNumber,
      meta: [
        { label: 'Tanggal', value: formatDateID(c.date) },
        { label: 'Pemohon', value: `${c.requester} (${c.division})` },
        { label: 'Kategori', value: c.category },
        { label: 'Status', value: c.status },
      ],
      headers: ['Keperluan / Keterangan', 'Nominal Diajukan'],
      rows: [[c.description, formatIDR(c.amount)]],
    });
  };

  return (
    <div className="space-y-4">
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari no CR, pemohon, keperluan..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status cash request"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="PENDING">Pending</option>
            <option value="DISETUJUI">Disetujui</option>
            <option value="DITOLAK">Ditolak</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'rekap-cash-request',
            ['No CR', 'Tanggal', 'Pemohon', 'Divisi', 'Kategori', 'Keterangan', 'Nominal', 'Status'],
            filtered.map((c) => [
              c.crNumber,
              c.date,
              c.requester,
              c.division,
              c.category,
              c.description,
              c.amount,
              c.status,
            ])
          )
        }
        addLabel="Ajukan Cash Request"
        onAdd={openDrawer}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada Cash Request"
          description="Ajukan permintaan dana operasional workshop, BBM, atau kebun beserta approval-nya."
          actionLabel="Ajukan Cash Request"
          onAction={openDrawer}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">No. CR &amp; Tanggal</th>
                  <th className="px-4 py-3">Pemohon &amp; Divisi</th>
                  <th className="px-4 py-3">Kategori &amp; Keterangan</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <div className="font-mono font-semibold text-ink">{c.crNumber}</div>
                      <div className="text-ink-2">{formatDateID(c.date)}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-ink">{c.requester}</div>
                      <div className="text-ink-2">{c.division}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-ink">{c.category}</div>
                      <div className="text-ink-2">{c.description}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatIDR(c.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handlePrint(c)}
                          aria-label={`Cetak ${c.crNumber}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-ink-2 hover:bg-subtle"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        {c.status === 'PENDING' && c.id && (
                          canApprove ? (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await db.cashRequests.update(c.id!, { status: 'DISETUJUI' });
                                  pushToast(`Cash Request ${c.crNumber} disetujui.`, 'success');
                                }}
                                aria-label={`Setujui ${c.crNumber}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await db.cashRequests.update(c.id!, { status: 'DITOLAK' });
                                  pushToast(`Cash Request ${c.crNumber} ditolak.`, 'info');
                                }}
                                aria-label={`Tolak ${c.crNumber}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md border border-line bg-subtle px-2 py-1 text-[11px] font-medium text-ink-3">
                              <Lock className="h-3 w-3" />
                              Finance
                            </span>
                          )
                        )}
                      </div>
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
        title="Ajukan Cash Request"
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
              form="cr-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Kirim Pengajuan
            </button>
          </div>
        }
      >
        <form id="cr-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Nomor CR</label>
              <input
                type="text"
                required
                value={crNumber}
                onChange={(e) => setCrNumber(e.target.value)}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Pemohon *</label>
              <input
                type="text"
                required
                value={requester}
                onChange={(e) => setRequester(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Divisi</label>
              <input
                type="text"
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CashRequest['category'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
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
            <label className="mb-1 block text-xs font-medium text-ink-2">Keperluan / Deskripsi *</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
