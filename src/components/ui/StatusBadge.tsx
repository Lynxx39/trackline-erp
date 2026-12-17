type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent';

const TONE_MAP: Record<Tone, string> = {
  neutral: 'bg-subtle text-ink-2 border-line',
  success: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  warning: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
  danger: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  info: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  accent: 'bg-accent-soft text-accent-ink border-accent/30',
};

const AUTO_STATUS_TONE: Record<string, Tone> = {
  OPERASI: 'success',
  AKTIF: 'success',
  SELESAI: 'success',
  DITERIMA: 'success',
  DISETUJUI: 'success',
  DIKELUARKAN: 'success',
  LUNAS: 'success',
  AMAN: 'success',
  LAYAK_PAKAI: 'success',
  IN: 'success',
  MASUK: 'success',

  STANDBY: 'info',
  DIAJUKAN: 'info',
  DIKIRIM: 'info',
  PROSES: 'info',
  REKONDISI: 'info',
  MONITORING: 'info',
  PROJECT: 'info',
  RENTAL: 'info',

  PENDING: 'warning',
  SEBAGIAN: 'warning',
  DRAFT: 'neutral',
  SEDANG: 'warning',
  SEGERA: 'warning',
  IJIN: 'warning',
  SAKIT: 'info',
  SH: 'accent',

  PERBAIKAN: 'danger',
  BELUM_BAYAR: 'danger',
  DITOLAK: 'danger',
  RESIGN: 'danger',
  ALPA: 'danger',
  OVERDUE: 'danger',
  KRITIS: 'danger',
  TINGGI: 'danger',
  TERTUNDA: 'danger',
  SCRAP: 'danger',
  OUT: 'warning',
  KELUAR: 'danger',
  RENDAH: 'neutral',
};

export function StatusBadge({
  status,
  label,
  tone,
}: {
  status: string;
  label?: string;
  tone?: Tone;
}) {
  const resolved = tone ?? AUTO_STATUS_TONE[status] ?? 'neutral';
  const display = label ?? status.replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium backdrop-blur-xs ${TONE_MAP[resolved]}`}
    >
      {display}
    </span>
  );
}
