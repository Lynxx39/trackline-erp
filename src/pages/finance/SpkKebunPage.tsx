import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db } from '../../db/database';
import type { SpkKebun, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatIDR, formatNumber, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function SpkKebunPage({ activeRole }: { activeRole: UserRole }) {
  const canEdit = canPerform(activeRole, 'FINANCE_LEDGER');
  const spks = useLiveQuery(() => db.spkKebun.orderBy('startDate').reverse().toArray(), [], []);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [spkNumber, setSpkNumber] = useState('');
  const [afdeling, setAfdeling] = useState('Afdeling I');
  const [contractorOrTeam, setContractorOrTeam] = useState('');
  const [workType, setWorkType] = useState('');
  const [targetHa, setTargetHa] = useState('30');
  const [realizedHa, setRealizedHa] = useState('0');
  const [contractValue, setContractValue] = useState('0');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [status, setStatus] = useState<SpkKebun['status']>('AKTIF');
  const [error, setError] = useState<string | null>(null);

  const filtered = spks.filter((s) => {
    const matchStatus = statusFilter === 'ALL' || s.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.spkNumber.toLowerCase().includes(q) ||
      s.afdeling.toLowerCase().includes(q) ||
      s.workType.toLowerCase().includes(q) ||
      s.contractorOrTeam.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openCreate = () => {
    setEditingId(null);
    setSpkNumber(`SPK-KBN-2026-${String(spks.length + 18).padStart(3, '0')}`);
    setAfdeling('Afdeling I');
    setContractorOrTeam('');
    setWorkType('');
    setTargetHa('30');
    setRealizedHa('0');
    setContractValue('90000000');
    setStartDate(todayISO());
    setEndDate(todayISO());
    setStatus('AKTIF');
    setError(null);
    setDrawerOpen(true);
  };

  const openEdit = (spk: SpkKebun) => {
    setEditingId(spk.id ?? null);
    setSpkNumber(spk.spkNumber);
    setAfdeling(spk.afdeling);
    setContractorOrTeam(spk.contractorOrTeam);
    setWorkType(spk.workType);
    setTargetHa(String(spk.targetHa));
    setRealizedHa(String(spk.realizedHa));
    setContractValue(String(spk.contractValue));
    setStartDate(spk.startDate);
    setEndDate(spk.endDate);
    setStatus(spk.status);
    setError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (endDate < startDate) {
      setError('Tanggal target selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    const cleanSpk = spkNumber.trim();
    if (spks.some((s) => s.spkNumber.trim().toLowerCase() === cleanSpk.toLowerCase() && s.id !== editingId)) {
      setError(`Nomor SPK "${cleanSpk}" sudah terdaftar.`);
      return;
    }
    const payload: Omit<SpkKebun, 'id'> = {
      spkNumber: cleanSpk,
      afdeling: afdeling.trim(),
      contractorOrTeam: contractorOrTeam.trim(),
      workType: workType.trim(),
      targetHa: Math.max(0.1, Number(targetHa) || 1),
      realizedHa: Math.max(0, Number(realizedHa) || 0),
      contractValue: Math.max(0, Number(contractValue) || 0),
      startDate,
      endDate,
      status,
    };
    if (editingId !== null) {
      await db.spkKebun.update(editingId, payload);
    } else {
      await db.spkKebun.add(payload);
    }
    setDrawerOpen(false);
  };

  return (
    <div className="space-y-4">
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nomor SPK, afdeling, jenis pekerjaan..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status SPK"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Status</option>
            <option value="AKTIF">Aktif</option>
            <option value="SELESAI">Selesai</option>
            <option value="TERTUNDA">Tertunda</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'rekap-spk-kebun',
            ['No SPK', 'Afdeling', 'Tim/Kontraktor', 'Jenis Kerja', 'Target Ha', 'Realisasi Ha', 'Nilai Kontrak', 'Mulai', 'Selesai', 'Status'],
            filtered.map((s) => [
              s.spkNumber,
              s.afdeling,
              s.contractorOrTeam,
              s.workType,
              s.targetHa,
              s.realizedHa,
              s.contractValue,
              s.startDate,
              s.endDate,
              s.status,
            ])
          )
        }
        addLabel={canEdit ? 'Tambah SPK Kebun' : undefined}
        onAdd={canEdit ? openCreate : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada SPK Kebun"
          description="Catat SPK pekerjaan lahan, cuci parit, atau perkerasan jalan per afdeling beserta progres hektarnya."
          actionLabel={canEdit ? 'Tambah SPK Kebun' : undefined}
          onAction={canEdit ? openCreate : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">No. SPK &amp; Afdeling</th>
                  <th className="px-4 py-3">Pekerjaan &amp; Pelaksana</th>
                  <th className="px-4 py-3">Progres Realisasi</th>
                  <th className="px-4 py-3 text-right">Nilai Kontrak</th>
                  <th className="px-4 py-3">Periode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((s) => {
                  const pct = Math.min(100, Math.round((s.realizedHa / Math.max(1, s.targetHa)) * 100));
                  return (
                    <tr key={s.id} className="hover:bg-subtle/40">
                      <td className="px-4 py-3 text-xs">
                        <div className="font-mono font-semibold text-ink">{s.spkNumber}</div>
                        <div className="text-ink-2">{s.afdeling}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-ink">{s.workType}</div>
                        <div className="text-ink-2">{s.contractorOrTeam}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                          <span>
                            {formatNumber(s.realizedHa, 1)} / {formatNumber(s.targetHa, 1)} Ha
                          </span>
                          <span className="font-semibold text-ink">{pct}%</span>
                        </div>
                        <div className="mt-1.5 h-2 w-36 overflow-hidden rounded-full bg-subtle">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatIDR(s.contractValue)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-2">
                        {formatDateID(s.startDate)} — {formatDateID(s.endDate)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="h-8 rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-subtle"
                          >
                            Update Progres
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                            <Lock className="h-3 w-3" />
                            Finance
                          </span>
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
        title={editingId !== null ? 'Update SPK Kebun' : 'Tambah SPK Kebun'}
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
              form="spk-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan SPK
            </button>
          </div>
        }
      >
        <form id="spk-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Nomor SPK *</label>
              <input
                type="text"
                required
                value={spkNumber}
                onChange={(e) => setSpkNumber(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Afdeling / Blok *</label>
              <input
                type="text"
                required
                value={afdeling}
                onChange={(e) => setAfdeling(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Jenis Pekerjaan *</label>
            <input
              type="text"
              required
              value={workType}
              onChange={(e) => setWorkType(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Tim / Kontraktor *</label>
            <input
              type="text"
              required
              value={contractorOrTeam}
              onChange={(e) => setContractorOrTeam(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Target (Ha)</label>
              <input
                type="number"
                step="0.1"
                min={0.1}
                value={targetHa}
                onChange={(e) => setTargetHa(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Realisasi (Ha)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={realizedHa}
                onChange={(e) => setRealizedHa(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SpkKebun['status'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-2 text-sm"
              >
                <option value="AKTIF">Aktif</option>
                <option value="SELESAI">Selesai</option>
                <option value="TERTUNDA">Tertunda</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nilai Kontrak (Rp)</label>
            <input
              type="number"
              min={0}
              value={contractValue}
              onChange={(e) => setContractValue(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 font-mono text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Tanggal Mulai</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Target Selesai</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-line px-3 text-sm"
              />
            </div>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
