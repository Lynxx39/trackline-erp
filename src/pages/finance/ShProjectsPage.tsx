import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lock } from 'lucide-react';
import { canPerform } from '../../config/permissions';
import { db } from '../../db/database';
import type { ShProjectTx, UserRole } from '../../db/types';
import { exportToCsv, formatDateID, formatIDR, todayISO } from '../../utils/format';
import { DataToolbar } from '../../components/ui/DataToolbar';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function ShProjectsPage({ activeRole }: { activeRole: UserRole }) {
  const canEdit = canPerform(activeRole, 'FINANCE_LEDGER');
  const txs = useLiveQuery(() => db.shProjectTx.orderBy('date').reverse().toArray(), [], []);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [date, setDate] = useState(todayISO());
  const [refCode, setRefCode] = useState('');
  const [category, setCategory] = useState<ShProjectTx['category']>('PROJECT');
  const [projectName, setProjectName] = useState('');
  const [direction, setDirection] = useState<ShProjectTx['direction']>('MASUK');
  const [amount, setAmount] = useState('0');
  const [description, setDescription] = useState('');

  const filtered = txs.filter((t) => {
    const matchCat = catFilter === 'ALL' || t.category === catFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      t.refCode.toLowerCase().includes(q) ||
      t.projectName.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const totalIn = filtered.filter((t) => t.direction === 'MASUK').reduce((acc, t) => acc + t.amount, 0);
  const totalOut = filtered.filter((t) => t.direction === 'KELUAR').reduce((acc, t) => acc + t.amount, 0);

  const openDrawer = () => {
    setDate(todayISO());
    setRefCode(`TRX-SH-${String(txs.length + 214)}`);
    setCategory('PROJECT');
    setProjectName('');
    setDirection('MASUK');
    setAmount('0');
    setDescription('');
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await db.shProjectTx.add({
      date,
      refCode: refCode.trim(),
      category,
      projectName: projectName.trim(),
      direction,
      amount: Math.max(0, Number(amount) || 0),
      description: description.trim() || '-',
    });
    setDrawerOpen(false);
  };

  return (
    <div className="space-y-4">
      {!canEdit && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-ink-2">
          <Lock className="h-3.5 w-3.5 text-accent" />
          <span>Mode baca saja — pencatatan transaksi SH &amp; Project khusus role Finance / Owner.</span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Kas Masuk (SH &amp; Project)</div>
          <div className="mt-1 font-mono text-lg font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatIDR(totalIn)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Total Pengeluaran (SH &amp; Project)</div>
          <div className="mt-1 font-mono text-lg font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
            {formatIDR(totalOut)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-ink-2">Saldo Bersih</div>
          <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
            {formatIDR(totalIn - totalOut)}
          </div>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari kode transaksi, nama project, deskripsi..."
        filters={
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Filter kategori transaksi"
            className="h-11 rounded-xl border border-line bg-subtle px-3 text-sm md:h-9"
          >
            <option value="ALL">Semua Kategori</option>
            <option value="SH">SH (Shareholder / Sharing Hasil)</option>
            <option value="PROJECT">Project</option>
            <option value="RENTAL">Rental Unit</option>
          </select>
        }
        onExportCsv={() =>
          exportToCsv(
            'transaksi-sh-project',
            ['Tanggal', 'Kode', 'Kategori', 'Nama Project / SH', 'Arah', 'Nominal', 'Deskripsi'],
            filtered.map((t) => [
              t.date,
              t.refCode,
              t.category,
              t.projectName,
              t.direction,
              t.amount,
              t.description,
            ])
          )
        }
        addLabel={canEdit ? 'Catat Transaksi SH / Project' : undefined}
        onAdd={canEdit ? openDrawer : undefined}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada transaksi SH & Project"
          description="Catat penerimaan maupun pengeluaran untuk project kebun, rental alat, atau sharing hasil."
          actionLabel={canEdit ? 'Catat Transaksi' : undefined}
          onAction={canEdit ? openDrawer : undefined}
        />
      ) : (
        <div className="overflow-hidden glass-panel rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                  <th className="px-4 py-3">Tanggal &amp; Kode</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Nama Project / SH &amp; Keterangan</th>
                  <th className="px-4 py-3">Arus</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-subtle/40">
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <div className="font-mono font-semibold text-ink">{t.refCode}</div>
                      <div className="text-ink-2">{formatDateID(t.date)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={t.category} />
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-ink">{t.projectName}</div>
                      <div className="text-ink-2">{t.description}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={t.direction} />
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                        t.direction === 'MASUK' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {t.direction === 'MASUK' ? '+' : '-'}
                      {formatIDR(t.amount)}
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
        title="Catat Transaksi SH &amp; Project"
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
              form="sh-form"
              className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-[#121417] hover:bg-accent-hover"
            >
              Simpan Transaksi
            </button>
          </div>
        }
      >
        <form id="sh-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Kode Ref</label>
              <input
                type="text"
                required
                value={refCode}
                onChange={(e) => setRefCode(e.target.value)}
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
              <label className="mb-1 block text-xs font-medium text-ink-2">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ShProjectTx['category'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="PROJECT">Project</option>
                <option value="SH">SH</option>
                <option value="RENTAL">Rental</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Arus Kas</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as ShProjectTx['direction'])}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="MASUK">Kas Masuk (+)</option>
                <option value="KELUAR">Kas Keluar (-)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Nama Project / Akun SH *</label>
            <input
              type="text"
              required
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="h-10 w-full rounded-lg border border-line px-3 text-sm"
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

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">Keterangan</label>
            <textarea
              rows={2}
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
