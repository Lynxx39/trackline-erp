import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Lock, X } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db, decidePartRequest } from '../../db/database';
import type { UserRole } from '../../db/types';
import { exportToCsv, formatDateID, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

export function PartRequestsPage({ activeRole }: { activeRole: UserRole }) {
  const requests = useLiveQuery(
    () => db.partRequests.orderBy('date').reverse().toArray(),
    [],
    []
  );
  const parts = useLiveQuery(() => db.parts.orderBy('name').toArray(), [], []);
  const units = useLiveQuery(() => db.units.orderBy('code').toArray(), [], []);
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [reqNumber, setReqNumber] = useState('');
  const [date, setDate] = useState(todayISO());
  const [unitId, setUnitId] = useState('');
  const [partId, setPartId] = useState('');
  const [qty, setQty] = useState('1');
  const [requester, setRequester] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canCreate = canPerform(activeRole, 'PART_REQUEST_CREATE');
  const canApprove = canPerform(activeRole, 'PART_REQUEST_APPROVE');

  const partMap = new Map(parts.map((p) => [p.id, p]));

  const filtered = requests.filter((r) => {
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.reqNumber.toLowerCase().includes(q) ||
      r.unitCode.toLowerCase().includes(q) ||
      r.partName.toLowerCase().includes(q) ||
      r.requester.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openDrawer = () => {
    setReqNumber(`REQ-2026-${String(requests.length + 33).padStart(3, '0')}`);
    setDate(todayISO());
    setUnitId(units[0]?.id ? String(units[0].id) : '');
    setPartId(parts[0]?.id ? String(parts[0].id) : '');
    setQty('1');
    setRequester('');
    setNotes('');
    setError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const unit = units.find((u) => String(u.id) === unitId);
    const part = parts.find((p) => String(p.id) === partId);
    if (!unit || !part) {
      setError('Unit dan sparepart wajib dipilih.');
      return;
    }
    await db.partRequests.add({
      reqNumber: reqNumber.trim(),
      date,
      unitId: unit.id!,
      unitCode: unit.code,
      partId: part.id!,
      partNumber: part.partNumber,
      partName: part.name,
      qty: Math.max(1, Number(qty) || 1),
      requester: requester.trim() || 'Mekanik Workshop',
      notes: notes.trim() || '-',
      status: 'PENDING',
    });
    pushToast(`Permintaan ${reqNumber.trim()} dikirim ke Gudang.`);
    setDrawerOpen(false);
  };

  const handleDecide = async (id: number, decision: 'DIKELUARKAN' | 'DITOLAK') => {
    setError(null);
    try {
      await decidePartRequest(id, decision, `Admin ${activeRole}`, todayISO());
      pushToast(
        decision === 'DIKELUARKAN'
          ? 'Part disetujui, stok gudang dipotong & masuk History Unit.'
          : 'Permintaan part ditolak.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses permintaan part.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
        <div className="text-ink-2">
          Alur Lintas Aktor: <strong className="text-ink">Workshop</strong> mengajukan permintaan part →{' '}
          <strong className="text-ink">Gudang / Owner</strong> menyetujui untuk memotong stok &amp; mencatat ke{' '}
          <strong className="text-ink">History Part Unit</strong>.
        </div>
        {!canApprove && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-subtle px-2.5 py-1 text-[11px] font-medium text-ink-2">
            <Lock className="h-3 w-3 text-accent" />
            Approval dikunci (Khusus Gudang / Owner)
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari no req, unit, part, mekanik..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status permintaan part"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm text-ink md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="PENDING">Pending (Menunggu Gudang)</option>
            <option value="DIKELUARKAN">Dikeluarkan</option>
            <option value="DITOLAK">Ditolak</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'permintaan-part-workshop',
            ['No Req', 'Tanggal', 'Unit', 'Part Number', 'Nama Part', 'Qty', 'Pemohon', 'Status', 'Catatan'],
            filtered.map((r) => [
              r.reqNumber,
              r.date,
              r.unitCode,
              r.partNumber,
              r.partName,
              r.qty,
              r.requester,
              r.status,
              r.notes,
            ])
          )
        }
        addLabel={canCreate ? 'Ajukan Permintaan Part' : undefined}
        onAdd={canCreate ? openDrawer : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada permintaan part"
          description="Workshop dapat mengajukan permintaan sparepart untuk unit agar Gudang menyetujui dan mengeluarkan stoknya."
          actionLabel={canCreate ? 'Ajukan Permintaan Part' : undefined}
          onAction={canCreate ? openDrawer : undefined}
        />
      ) : (
        <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">No. Req &amp; Tgl</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Sparepart &amp; Stok Gudang</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3">Pemohon &amp; Keperluan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi Gudang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => {
                  const p = partMap.get(r.partId);
                  return (
                    <tr key={r.id} className="hover:bg-subtle/40">
                      <td className="px-4 py-3 whitespace-nowrap text-xs">
                        <div className="font-mono font-semibold text-ink">{r.reqNumber}</div>
                        <div className="text-ink-2">{formatDateID(r.date)}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                        {r.unitCode}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-ink">{r.partName}</div>
                        <div className="font-mono text-ink-3">
                          {r.partNumber} · Stok baru: {p ? p.stockNew : '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                        {r.qty}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium text-ink">{r.requester}</div>
                        <div className="text-ink-2">{r.notes}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {r.status === 'PENDING' && r.id ? (
                          canApprove ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDecide(r.id!, 'DIKELUARKAN')}
                                aria-label={`Keluarkan ${r.reqNumber}`}
                                className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Keluarkan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDecide(r.id!, 'DITOLAK')}
                                aria-label={`Tolak ${r.reqNumber}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-ink-3">Menunggu Gudang</span>
                          )
                        ) : (
                          <span className="text-[11px] text-ink-3">{r.approvedBy ?? '-'}</span>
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
        title="Ajukan Permintaan Part Workshop"
        description="Setelah disetujui Gudang, stok otomatis terpotong dan masuk History Part Unit."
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
              form="part-req-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Kirim Permintaan
            </button>
          </div>
        }
      >
        <form id="part-req-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">No. Request</label>
              <input
                type="text"
                required
                value={reqNumber}
                onChange={(e) => setReqNumber(e.target.value)}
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
              <label className="mb-1 block text-xs font-medium text-ink-2">Unit Alat Berat *</label>
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {units.map((u) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.code} — {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Qty Diminta *</label>
              <input
                type="number"
                min={1}
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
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
                  {p.partNumber} — {p.name} (Stok: {p.stockNew})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Mekanik / Pemohon *</label>
            <input
              type="text"
              required
              value={requester}
              onChange={(e) => setRequester(e.target.value)}
              aria-label="Nama mekanik pemohon"
              placeholder="Rizky Pratama"
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Keperluan / Keluhan Unit</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              aria-label="Keperluan part"
              placeholder="Servis PM 250 / perbaikan cylinder..."
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
