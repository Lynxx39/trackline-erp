import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  ArrowLeftRight,
  Boxes,
  CalendarCheck,
  CalendarOff,
  ClipboardCheck,
  Clock,
  Cog,
  FileSpreadsheet,
  FileText,
  Gauge,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingCart,
  Trees,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import type { UserRole } from '../db/types';

export type PageId =
  | 'overview'
  | 'parts'
  | 'part-requests'
  | 'part-history'
  | 'stock-movements'
  | 'purchase-orders'
  | 'po-invoices'
  | 'stock-inventory'
  | 'units'
  | 'hm-recap'
  | 'repairs'
  | 'delivery-notes'
  | 'service-schedules'
  | 'pending-jobs'
  | 'cash-requests'
  | 'spk-kebun'
  | 'sh-projects'
  | 'receivables'
  | 'payables'
  | 'forecast'
  | 'employees'
  | 'leaves'
  | 'attendance';

export interface NavItem {
  id: PageId;
  label: string;
  subtitle: string;
  group: 'RINGKASAN' | 'GUDANG & PROCUREMENT' | 'WORKSHOP & UNIT' | 'KEUANGAN, KEBUN & HR';
  icon: LucideIcon;
  roles: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Ringkasan Operasional',
    subtitle: 'Monitor stok kritis, servis unit, arus kas & alert sesuai role',
    group: 'RINGKASAN',
    icon: LayoutDashboard,
    roles: ['Owner', 'Gudang', 'Workshop', 'Finance', 'HRD'],
  },
  {
    id: 'parts',
    label: 'Data Part',
    subtitle: 'Master sparepart, part number, rak & foto part',
    group: 'GUDANG & PROCUREMENT',
    icon: Package,
    roles: ['Owner', 'Gudang', 'Workshop'],
  },
  {
    id: 'part-requests',
    label: 'Permintaan Part',
    subtitle: 'Pengajuan part Workshop → Approval Gudang & potong stok otomatis',
    group: 'GUDANG & PROCUREMENT',
    icon: ClipboardCheck,
    roles: ['Owner', 'Gudang', 'Workshop'],
  },
  {
    id: 'part-history',
    label: 'History Part Unit',
    subtitle: 'Riwayat pemasangan & biaya part per unit alat berat',
    group: 'GUDANG & PROCUREMENT',
    icon: Activity,
    roles: ['Owner', 'Gudang', 'Workshop'],
  },
  {
    id: 'stock-movements',
    label: 'Barang Masuk & Keluar',
    subtitle: 'Mutasi stok barang baru & bekas dengan update saldo otomatis',
    group: 'GUDANG & PROCUREMENT',
    icon: ArrowLeftRight,
    roles: ['Owner', 'Gudang'],
  },
  {
    id: 'purchase-orders',
    label: 'PO Barang',
    subtitle: 'Purchase order multi-item, approval Finance, terima barang & cetak PO',
    group: 'GUDANG & PROCUREMENT',
    icon: ShoppingCart,
    roles: ['Owner', 'Gudang', 'Finance'],
  },
  {
    id: 'po-invoices',
    label: 'List Invoice PO',
    subtitle: 'Tagihan supplier dari PO yang terhubung ke kontrol hutang',
    group: 'GUDANG & PROCUREMENT',
    icon: Receipt,
    roles: ['Owner', 'Gudang', 'Finance'],
  },
  {
    id: 'stock-inventory',
    label: 'Stok Baru & Bekas Unit',
    subtitle: 'Saldo stok barang baru & inventaris part bekas/kanibal unit',
    group: 'GUDANG & PROCUREMENT',
    icon: Boxes,
    roles: ['Owner', 'Gudang', 'Workshop'],
  },
  {
    id: 'units',
    label: 'Master Unit Armada',
    subtitle: 'Kelola daftar unit alat berat, lokasi site, HM awal & status operasi',
    group: 'WORKSHOP & UNIT',
    icon: Cog,
    roles: ['Owner', 'Workshop'],
  },
  {
    id: 'hm-recap',
    label: 'Rekap HM',
    subtitle: 'Catatan Hour Meter harian, jam kerja unit & konsumsi BBM',
    group: 'WORKSHOP & UNIT',
    icon: Gauge,
    roles: ['Owner', 'Workshop'],
  },
  {
    id: 'repairs',
    label: 'Hasil Perbaikan Unit',
    subtitle: 'Riwayat keluhan, tindakan mekanik, downtime & biaya perbaikan',
    group: 'WORKSHOP & UNIT',
    icon: Wrench,
    roles: ['Owner', 'Workshop'],
  },
  {
    id: 'delivery-notes',
    label: 'Rekap Surat Jalan',
    subtitle: 'Logistik pengiriman barang antar site & cetak surat jalan',
    group: 'WORKSHOP & UNIT',
    icon: Truck,
    roles: ['Owner', 'Gudang', 'Workshop'],
  },
  {
    id: 'service-schedules',
    label: 'Rekap Jadwal Servis',
    subtitle: 'Tracking PM 250/500/1000/2000 otomatis terhadap HM aktual',
    group: 'WORKSHOP & UNIT',
    icon: CalendarCheck,
    roles: ['Owner', 'Workshop'],
  },
  {
    id: 'pending-jobs',
    label: 'Rekap Job Pending',
    subtitle: 'Antrean pekerjaan tertunda beserta kendala & prioritas',
    group: 'WORKSHOP & UNIT',
    icon: AlertTriangle,
    roles: ['Owner', 'Workshop'],
  },
  {
    id: 'cash-requests',
    label: 'Cash Request',
    subtitle: 'Pengajuan dana operasional, approval Finance & cetak form CR',
    group: 'KEUANGAN, KEBUN & HR',
    icon: Wallet,
    roles: ['Owner', 'Finance', 'Workshop', 'Gudang', 'HRD'],
  },
  {
    id: 'spk-kebun',
    label: 'Rekap SPK Kebun',
    subtitle: 'Monitoring SPK per afdeling, target Ha vs realisasi & kontrak',
    group: 'KEUANGAN, KEBUN & HR',
    icon: Trees,
    roles: ['Owner', 'Finance'],
  },
  {
    id: 'sh-projects',
    label: 'Transaksi SH & Project',
    subtitle: 'Arus kas masuk & keluar kategori SH, Project & Rental unit',
    group: 'KEUANGAN, KEBUN & HR',
    icon: ArrowDownUp,
    roles: ['Owner', 'Finance'],
  },
  {
    id: 'receivables',
    label: 'Form Kontrol Piutang',
    subtitle: 'Monitoring tagihan klien, jatuh tempo & pembayaran bertahap',
    group: 'KEUANGAN, KEBUN & HR',
    icon: FileSpreadsheet,
    roles: ['Owner', 'Finance'],
  },
  {
    id: 'payables',
    label: 'Form Kontrol Hutang',
    subtitle: 'Kontrol hutang vendor & sinkronisasi otomatis dari invoice PO',
    group: 'KEUANGAN, KEBUN & HR',
    icon: FileText,
    roles: ['Owner', 'Finance'],
  },
  {
    id: 'forecast',
    label: 'Forecast Arus Kas',
    subtitle: 'Proyeksi kas masuk & keluar 4 bulan ke depan berbasis data live',
    group: 'KEUANGAN, KEBUN & HR',
    icon: TrendingUp,
    roles: ['Owner', 'Finance'],
  },
  {
    id: 'employees',
    label: 'Data Karyawan',
    subtitle: 'Direktori karyawan aktif, masuk baru & riwayat resign',
    group: 'KEUANGAN, KEBUN & HR',
    icon: Users,
    roles: ['Owner', 'HRD'],
  },
  {
    id: 'leaves',
    label: 'Cuti Karyawan',
    subtitle: 'Pengajuan cuti tahunan, approval HRD & pemotongan kuota otomatis',
    group: 'KEUANGAN, KEBUN & HR',
    icon: CalendarOff,
    roles: ['Owner', 'HRD'],
  },
  {
    id: 'attendance',
    label: 'Absensi Karyawan',
    subtitle: 'Pencatatan ijin, sakit & alpa dengan rekap agregat bulanan',
    group: 'KEUANGAN, KEBUN & HR',
    icon: Clock,
    roles: ['Owner', 'HRD'],
  },
];

export const NAV_GROUPS: NavItem['group'][] = [
  'RINGKASAN',
  'GUDANG & PROCUREMENT',
  'WORKSHOP & UNIT',
  'KEUANGAN, KEBUN & HR',
];

export const ROLES: UserRole[] = ['Owner', 'Gudang', 'Workshop', 'Finance', 'HRD'];
