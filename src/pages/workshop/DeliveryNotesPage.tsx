import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, Lock, Printer } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db } from '../../db/database';
import type { DeliveryNote, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, printDocument, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function DeliveryNotesPage({ activeRole }: { activeRole: UserRole }) {
  const canManage = canPerform(activeRole, 'SJ_MANAGE');
  const notesList = useLiveQuery(
    () => db.deliveryNotes.orderBy('date').reverse().toArray(),
    [],
    []
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [sjNumber, setSjNumber] = useState('');
  const [date, setDate] = useState(todayISO());
  const [destination, setDestination] = useState('');
  const [sender, setSender] = useState('Gudang Pusat Workshop');
  const [receiver, setReceiver] = useState('');
  const [driver, setDriver] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [itemsSummary, setItemsSummary] = useState('');

  const filtered = notesList.filter((d) => {
    const matchStatus = statusFilter === 'ALL' || d.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      d.sjNumber.toLowerCase().includes(q) ||
      d.destination.toLowerCase().includes(q) ||
      d.driver.toLowerCase().includes(q) ||
      d.itemsSummary.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openDrawer = () => {
    setSjNumber(`SJ-2026-${String(notesList.length + 43).padStart(3, '0')}`);
    setDate(todayISO());
    setDestination('');
    setSender('Gudang Pusat Workshop');
    setReceiver('');
    setDriver('');
    setVehiclePlate('');
    setItemsSummary('');
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await db.deliveryNotes.add({
      sjNumber: sjNumber.trim(),
      date,
      destination: destination.trim(),
      sender: sender.trim(),
      receiver: receiver.trim() || '-',
      driver: driver.trim() || '-',
      vehiclePlate: vehiclePlate.trim() || '-',
      itemsSummary: itemsSummary.trim(),
      status: 'DIKIRIM',
    });
    setDrawerOpen(false);
  };

  const handleMarkReceived = async (sj: DeliveryNote) => {
    if (!sj.id) return;
    await db.deliveryNotes.update(sj.id, { status: 'DITERIMA' });
  };

  const handlePrintSj = (sj: DeliveryNote) => {
    printDocument({
      docTitle: 'Surat Jalan',
      docCode: sj.sjNumber,
      meta: [
        { label: 'Tanggal', value: formatDateID(sj.date) },
        { label: 'Tujuan', value: sj.destination },
        { label: 'Pengirim', value: sj.sender },
        { label: 'Penerima', value: sj.receiver },
        { label: 'Supir / Armada', value: `${sj.driver} (${sj.vehiclePlate})` },
        { label: 'Status', value: sj.status },
      ],
      headers: ['No', 'Rincian Barang yang Dikirim'],
      rows: [['1', sj.itemsSummary]],
      footerNote: 'Harap periksa kesesuaian fisik barang saat serah terima di lokasi.',
    });
  };

  return (
    <div className="space-y-4">
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari no SJ, tujuan, supir, rincian barang..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status surat jalan"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="DIKIRIM">Dikirim</option>
            <option value="DITERIMA">Diterima</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'rekap-surat-jalan',
            ['No SJ', 'Tanggal', 'Tujuan', 'Pengirim', 'Penerima', 'Supir', 'Plat', 'Rincian Barang', 'Status'],
            filtered.map((s) => [
              s.sjNumber,
              s.date,
              s.destination,
              s.sender,
              s.receiver,
              s.driver,
              s.vehiclePlate,
              s.itemsSummary,
              s.status,
            ])
          )
        }
        addLabel={canManage ? 'Buat Surat Jalan' : undefined}
        onAdd={canManage ? openDrawer : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada Surat Jalan"
          description="Catat pengiriman sparepart atau material ke site dan cetak surat jalannya langsung."
          actionLabel={canManage ? 'Buat Surat Jalan' : undefined}
          onAction={canManage ? openDrawer : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">No. SJ &amp; Tanggal</th>
                  <th className="px-4 py-3">Tujuan &amp; Penerima</th>
                  <th className="px-4 py-3">Supir / Plat</th>
                  <th className="px-4 py-3">Rincian Barang</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((sj) => (
                  <tr key={sj.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <div className="font-mono font-semibold text-ink">{sj.sjNumber}</div>
                      <div className="text-ink-2">{formatDateID(sj.date)}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-ink">{sj.destination}</div>
                      <div className="text-ink-2">Penerima: {sj.receiver}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">
                      <div className="font-medium text-ink">{sj.driver}</div>
                      <div className="font-mono">{sj.vehiclePlate}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink">{sj.itemsSummary}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={sj.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePrintSj(sj)}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-subtle"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Cetak</span>
                        </button>
                        {sj.status === 'DIKIRIM' && (
                          canManage ? (
                            <button
                              type="button"
                              onClick={() => handleMarkReceived(sj)}
                              className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-xs font-medium text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Diterima</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                              <Lock className="h-3 w-3" />
                              Gudang/Workshop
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
        title="Buat Surat Jalan"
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
              form="sj-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Surat Jalan
            </button>
          </div>
        }
      >
        <form id="sj-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Nomor SJ *</label>
              <input
                type="text"
                required
                value={sjNumber}
                onChange={(e) => setSjNumber(e.target.value)}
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

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Tujuan Site / Kebun *</label>
            <input
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              aria-label="Tujuan site atau kebun"
              placeholder="Site Afdeling II — Blok B4"
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Pengirim</label>
              <input
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Penerima</label>
              <input
                type="text"
                value={receiver}
                onChange={(e) => setReceiver(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Nama Supir</label>
              <input
                type="text"
                value={driver}
                onChange={(e) => setDriver(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Plat Nomor Kendaraan</label>
              <input
                type="text"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                aria-label="Plat nomor kendaraan"
                placeholder="KH 8421 AB"
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Rincian Barang *</label>
            <textarea
              rows={3}
              required
              value={itemsSummary}
              onChange={(e) => setItemsSummary(e.target.value)}
              aria-label="Rincian barang yang dikirim"
              placeholder="2 pcs Filter Oli, 1 set Seal Kit Boom..."
              className="w-full rounded-lg border border-line p-3 text-sm"
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
