export type UserRole = 'Owner' | 'Gudang' | 'Workshop' | 'Finance' | 'HRD';

export interface Unit {
  id?: number;
  code: string;
  name: string;
  category: 'Excavator' | 'Bulldozer' | 'Dump Truck' | 'Motor Grader' | 'Wheel Loader';
  brand: string;
  model: string;
  currentHM: number;
  siteLocation: string;
  status: 'OPERASI' | 'STANDBY' | 'PERBAIKAN';
}

export interface Part {
  id?: number;
  partNumber: string;
  name: string;
  category: string;
  unitMeasure: string;
  price: number;
  stockNew: number;
  minStock: number;
  stockUsed: number;
  rackLocation: string;
  photoDataUrl: string;
  updatedAt: string;
}

export interface StockMovement {
  id?: number;
  date: string;
  type: 'IN' | 'OUT';
  condition: 'BARU' | 'BEKAS';
  partId: number;
  partNumber: string;
  partName: string;
  qty: number;
  unitPrice: number;
  unitId?: number;
  unitCode?: string;
  hmAtInstall?: number;
  mechanic?: string;
  refNumber: string;
  notes: string;
}

export interface UsedPartStock {
  id?: number;
  partId?: number;
  partNumber: string;
  partName: string;
  sourceUnitId: number;
  sourceUnitCode: string;
  condition: 'LAYAK_PAKAI' | 'REKONDISI' | 'SCRAP';
  qty: number;
  rackLocation: string;
  removedDate: string;
  notes: string;
}

export interface PoLineItem {
  partId: number;
  partNumber: string;
  partName: string;
  qty: number;
  unitPrice: number;
}

export interface PurchaseOrder {
  id?: number;
  poNumber: string;
  date: string;
  supplier: string;
  status: 'DRAFT' | 'DIAJUKAN' | 'DISETUJUI' | 'DITERIMA';
  items: PoLineItem[];
  total: number;
  notes: string;
}

export interface PoInvoice {
  id?: number;
  invoiceNumber: string;
  poId: number;
  poNumber: string;
  supplier: string;
  invoiceDate: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: 'BELUM_BAYAR' | 'SEBAGIAN' | 'LUNAS';
  notes: string;
}

export interface HmRecap {
  id?: number;
  date: string;
  unitId: number;
  unitCode: string;
  operator: string;
  hmStart: number;
  hmEnd: number;
  hoursWorked: number;
  fuelLiters: number;
  location: string;
  notes: string;
}

export interface RepairRecap {
  id?: number;
  date: string;
  unitId: number;
  unitCode: string;
  complaint: string;
  actionTaken: string;
  mechanic: string;
  downtimeHours: number;
  partsUsed: string;
  cost: number;
  status: 'SELESAI' | 'MONITORING';
}

export interface DeliveryNote {
  id?: number;
  sjNumber: string;
  date: string;
  destination: string;
  sender: string;
  receiver: string;
  driver: string;
  vehiclePlate: string;
  itemsSummary: string;
  status: 'DIKIRIM' | 'DITERIMA';
}

export interface ServiceSchedule {
  id?: number;
  unitId: number;
  unitCode: string;
  serviceType: 'PM 250' | 'PM 500' | 'PM 1000' | 'PM 2000';
  intervalHM: number;
  lastServiceHM: number;
  nextServiceHM: number;
  lastServiceDate: string;
  notes: string;
}

export interface PendingJob {
  id?: number;
  createdDate: string;
  unitId: number;
  unitCode: string;
  title: string;
  priority: 'TINGGI' | 'SEDANG' | 'RENDAH';
  blocker: string;
  assignedTo: string;
  targetDate: string;
  status: 'PENDING' | 'PROSES' | 'SELESAI';
}

export interface CashRequest {
  id?: number;
  crNumber: string;
  date: string;
  requester: string;
  division: string;
  category: 'Operasional Lapangan' | 'Pembelian Part' | 'BBM & Pelumas' | 'Perbaikan Unit' | 'Konsumsi & Umum';
  description: string;
  amount: number;
  status: 'PENDING' | 'DISETUJUI' | 'DITOLAK';
}

export interface SpkKebun {
  id?: number;
  spkNumber: string;
  afdeling: string;
  contractorOrTeam: string;
  workType: string;
  targetHa: number;
  realizedHa: number;
  contractValue: number;
  startDate: string;
  endDate: string;
  status: 'AKTIF' | 'SELESAI' | 'TERTUNDA';
}

export interface ShProjectTx {
  id?: number;
  date: string;
  refCode: string;
  category: 'SH' | 'PROJECT' | 'RENTAL';
  projectName: string;
  direction: 'MASUK' | 'KELUAR';
  amount: number;
  description: string;
}

export interface Receivable {
  id?: number;
  invoiceNo: string;
  clientName: string;
  description: string;
  issueDate: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: 'BELUM_BAYAR' | 'SEBAGIAN' | 'LUNAS';
}

export interface Payable {
  id?: number;
  refNo: string;
  vendorName: string;
  sourcePoInvoiceId?: number;
  description: string;
  issueDate: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: 'BELUM_BAYAR' | 'SEBAGIAN' | 'LUNAS';
}

export interface ForecastManualItem {
  id?: number;
  monthKey: string; // YYYY-MM
  label: string;
  direction: 'MASUK' | 'KELUAR';
  amount: number;
}

export interface Employee {
  id?: number;
  nik: string;
  name: string;
  role: string;
  division: 'Workshop' | 'Gudang' | 'Operasional Unit' | 'Kebun' | 'Finance & Admin';
  joinDate: string;
  phone: string;
  status: 'AKTIF' | 'RESIGN';
  resignDate?: string;
  resignReason?: string;
  leaveQuota: number;
  leaveUsed: number;
}

export interface LeaveRequest {
  id?: number;
  employeeId: number;
  employeeName: string;
  division: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: 'PENDING' | 'DISETUJUI' | 'DITOLAK';
}

export interface AttendanceRecord {
  id?: number;
  date: string;
  employeeId: number;
  employeeName: string;
  division: string;
  status: 'IJIN' | 'SAKIT' | 'ALPA';
  notes: string;
}

export interface PartRequest {
  id?: number;
  reqNumber: string;
  date: string;
  unitId: number;
  unitCode: string;
  partId: number;
  partNumber: string;
  partName: string;
  qty: number;
  requester: string;
  notes: string;
  status: 'PENDING' | 'DIKELUARKAN' | 'DITOLAK';
  approvedBy?: string;
  approvedDate?: string;
}
