import Dexie, { type Table } from 'dexie';
import type {
  AttendanceRecord,
  CashRequest,
  DeliveryNote,
  Employee,
  ForecastManualItem,
  HmRecap,
  LeaveRequest,
  Part,
  PartRequest,
  Payable,
  PendingJob,
  PoInvoice,
  PurchaseOrder,
  Receivable,
  RepairRecap,
  ServiceSchedule,
  ShProjectTx,
  SpkKebun,
  StockMovement,
  Unit,
  UsedPartStock,
} from './types';

export class TracklineDatabase extends Dexie {
  units!: Table<Unit, number>;
  parts!: Table<Part, number>;
  partRequests!: Table<PartRequest, number>;
  stockMovements!: Table<StockMovement, number>;
  usedPartStocks!: Table<UsedPartStock, number>;
  purchaseOrders!: Table<PurchaseOrder, number>;
  poInvoices!: Table<PoInvoice, number>;
  hmRecaps!: Table<HmRecap, number>;
  repairRecaps!: Table<RepairRecap, number>;
  deliveryNotes!: Table<DeliveryNote, number>;
  serviceSchedules!: Table<ServiceSchedule, number>;
  pendingJobs!: Table<PendingJob, number>;
  cashRequests!: Table<CashRequest, number>;
  spkKebun!: Table<SpkKebun, number>;
  shProjectTx!: Table<ShProjectTx, number>;
  receivables!: Table<Receivable, number>;
  payables!: Table<Payable, number>;
  forecastManual!: Table<ForecastManualItem, number>;
  employees!: Table<Employee, number>;
  leaveRequests!: Table<LeaveRequest, number>;
  attendanceRecords!: Table<AttendanceRecord, number>;

  constructor() {
    super('TracklineERP_v1');
    this.version(1).stores({
      units: '++id, code, category, status',
      parts: '++id, partNumber, name, category',
      stockMovements: '++id, date, type, condition, partId, unitId',
      usedPartStocks: '++id, partNumber, sourceUnitId, condition, removedDate',
      purchaseOrders: '++id, poNumber, date, supplier, status',
      poInvoices: '++id, invoiceNumber, poId, invoiceDate, status, dueDate',
      hmRecaps: '++id, date, unitId',
      repairRecaps: '++id, date, unitId, status',
      deliveryNotes: '++id, sjNumber, date, status',
      serviceSchedules: '++id, unitId, serviceType',
      pendingJobs: '++id, createdDate, unitId, priority, status',
      cashRequests: '++id, crNumber, date, status, division',
      spkKebun: '++id, spkNumber, afdeling, startDate, status',
      shProjectTx: '++id, date, category, direction',
      receivables: '++id, invoiceNo, status, dueDate',
      payables: '++id, refNo, sourcePoInvoiceId, status, dueDate',
      forecastManual: '++id, monthKey, direction',
      employees: '++id, nik, name, division, status',
      leaveRequests: '++id, employeeId, status, startDate',
      attendanceRecords: '++id, date, employeeId, status',
    });
    this.version(2).stores({
      poInvoices: '++id, invoiceNumber, poId, invoiceDate, status, dueDate',
      spkKebun: '++id, spkNumber, afdeling, startDate, status',
    });
    this.version(3).stores({
      partRequests: '++id, reqNumber, date, unitId, partId, status',
    });
  }
}

export const db = new TracklineDatabase();

/**
 * Mencatat mutasi barang masuk / keluar dan menyinkronkan saldo stok part secara atomik.
 */
export async function recordStockMovement(
  payload: Omit<StockMovement, 'id' | 'partNumber' | 'partName' | 'unitPrice' | 'unitCode'>
): Promise<void> {
  await db.transaction('rw', [db.parts, db.units, db.stockMovements], async () => {
    const part = await db.parts.get(payload.partId);
    if (!part) throw new Error('Sparepart tidak ditemukan.');
    if (payload.qty <= 0) throw new Error('Jumlah harus lebih dari 0.');

    const delta = payload.type === 'IN' ? payload.qty : -payload.qty;
    if (payload.condition === 'BARU') {
      const nextStock = part.stockNew + delta;
      if (nextStock < 0) {
        throw new Error(`Stok baru ${part.name} tidak mencukupi (tersedia ${part.stockNew}).`);
      }
      await db.parts.update(part.id!, {
        stockNew: nextStock,
        updatedAt: payload.date,
      });
    } else {
      const nextUsed = part.stockUsed + delta;
      if (nextUsed < 0) {
        throw new Error(`Stok bekas ${part.name} tidak mencukupi (tersedia ${part.stockUsed}).`);
      }
      await db.parts.update(part.id!, {
        stockUsed: nextUsed,
        updatedAt: payload.date,
      });
    }

    let unitCode: string | undefined;
    if (payload.unitId) {
      const unit = await db.units.get(payload.unitId);
      unitCode = unit?.code;
    }

    await db.stockMovements.add({
      ...payload,
      partNumber: part.partNumber,
      partName: part.name,
      unitPrice: part.price,
      unitCode,
    });
  });
}

/**
 * Menerbitkan Invoice dari Purchase Order sekaligus membuat catatan Hutang di Kontrol Hutang.
 */
export async function createInvoiceFromPo(input: {
  poId: number;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  notes: string;
}): Promise<void> {
  await db.transaction('rw', [db.purchaseOrders, db.poInvoices, db.payables], async () => {
    const po = await db.purchaseOrders.get(input.poId);
    if (!po) throw new Error('PO tidak ditemukan.');
    if (po.status !== 'DISETUJUI' && po.status !== 'DITERIMA') {
      throw new Error('PO harus disetujui Finance terlebih dahulu sebelum menerbitkan invoice.');
    }
    const existing = await db.poInvoices.where('poId').equals(input.poId).first();
    if (existing) {
      throw new Error(`Invoice untuk PO ${po.poNumber} sudah diterbitkan (${existing.invoiceNumber}).`);
    }

    const invoiceId = await db.poInvoices.add({
      invoiceNumber: input.invoiceNumber,
      poId: po.id!,
      poNumber: po.poNumber,
      supplier: po.supplier,
      invoiceDate: input.invoiceDate,
      dueDate: input.dueDate,
      amount: po.total,
      paidAmount: 0,
      status: 'BELUM_BAYAR',
      notes: input.notes,
    });

    await db.payables.add({
      refNo: input.invoiceNumber,
      vendorName: po.supplier,
      sourcePoInvoiceId: invoiceId,
      description: `Tagihan PO ${po.poNumber} (${po.items.length} item)`,
      issueDate: input.invoiceDate,
      dueDate: input.dueDate,
      amount: po.total,
      paidAmount: 0,
      status: 'BELUM_BAYAR',
    });
  });
}

/**
 * Mencatat pembayaran hutang dan menyinkronkan status ke Invoice PO terkait (jika ada).
 */
export async function recordPayablePayment(payableId: number, paymentAmount: number): Promise<void> {
  if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
    throw new Error('Nominal pembayaran harus lebih dari 0.');
  }
  await db.transaction('rw', [db.payables, db.poInvoices], async () => {
    const payable = await db.payables.get(payableId);
    if (!payable) throw new Error('Data hutang tidak ditemukan.');
    const remaining = payable.amount - payable.paidAmount;
    if (remaining <= 0) throw new Error('Hutang ini sudah lunas.');
    if (paymentAmount > remaining) {
      throw new Error(`Nominal pembayaran melebihi sisa hutang (${remaining.toLocaleString('id-ID')}).`);
    }

    const nextPaid = payable.paidAmount + paymentAmount;
    const nextStatus =
      nextPaid >= payable.amount ? 'LUNAS' : nextPaid > 0 ? 'SEBAGIAN' : 'BELUM_BAYAR';

    await db.payables.update(payableId, {
      paidAmount: nextPaid,
      status: nextStatus,
    });

    if (payable.sourcePoInvoiceId) {
      await db.poInvoices.update(payable.sourcePoInvoiceId, {
        paidAmount: nextPaid,
        status: nextStatus,
      });
    }
  });
}

/**
 * Mencatat pembayaran piutang secara bertahap atau lunas.
 */
export async function recordReceivablePayment(receivableId: number, paymentAmount: number): Promise<void> {
  if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
    throw new Error('Nominal penerimaan harus lebih dari 0.');
  }
  await db.transaction('rw', [db.receivables], async () => {
    const rec = await db.receivables.get(receivableId);
    if (!rec) throw new Error('Data piutang tidak ditemukan.');
    const remaining = rec.amount - rec.paidAmount;
    if (remaining <= 0) throw new Error('Piutang ini sudah lunas.');
    if (paymentAmount > remaining) {
      throw new Error(`Nominal penerimaan melebihi sisa piutang (${remaining.toLocaleString('id-ID')}).`);
    }

    const nextPaid = rec.paidAmount + paymentAmount;
    const nextStatus =
      nextPaid >= rec.amount ? 'LUNAS' : nextPaid > 0 ? 'SEBAGIAN' : 'BELUM_BAYAR';

    await db.receivables.update(receivableId, {
      paidAmount: nextPaid,
      status: nextStatus,
    });
  });
}

/**
 * Mencatat HM harian dan otomatis memperbarui HM aktual unit jika lebih tinggi.
 */
export async function recordHmEntry(input: {
  date: string;
  unitId: number;
  operator: string;
  hmStart: number;
  hmEnd: number;
  fuelLiters: number;
  location: string;
  notes: string;
}): Promise<void> {
  if (input.hmEnd < input.hmStart) {
    throw new Error('HM Akhir tidak boleh lebih kecil dari HM Awal.');
  }
  await db.transaction('rw', [db.units, db.hmRecaps], async () => {
    const unit = await db.units.get(input.unitId);
    if (!unit) throw new Error('Unit tidak ditemukan.');

    const hoursWorked = Number((input.hmEnd - input.hmStart).toFixed(1));
    await db.hmRecaps.add({
      ...input,
      unitCode: unit.code,
      hoursWorked,
    });

    if (input.hmEnd > unit.currentHM) {
      await db.units.update(unit.id!, { currentHM: input.hmEnd });
    }
  });
}

/**
 * Menyelesaikan jadwal servis PM dan menjadwalkan interval berikutnya otomatis.
 */
export async function completeServiceSchedule(scheduleId: number, serviceDate: string): Promise<void> {
  await db.transaction('rw', [db.serviceSchedules, db.units], async () => {
    const schedule = await db.serviceSchedules.get(scheduleId);
    if (!schedule) throw new Error('Jadwal servis tidak ditemukan.');
    const unit = await db.units.get(schedule.unitId);
    const currentHM = unit ? unit.currentHM : schedule.nextServiceHM;

    await db.serviceSchedules.update(scheduleId, {
      lastServiceHM: currentHM,
      nextServiceHM: currentHM + schedule.intervalHM,
      lastServiceDate: serviceDate,
    });
  });
}

/**
 * Menyelesaikan job pending dan langsung mencatatnya ke Rekap Hasil Perbaikan Unit.
 */
export async function completePendingJob(
  jobId: number,
  detail: { actionTaken: string; mechanic: string; downtimeHours: number; partsUsed: string; cost: number; date: string }
): Promise<void> {
  await db.transaction('rw', [db.pendingJobs, db.repairRecaps, db.units], async () => {
    const job = await db.pendingJobs.get(jobId);
    if (!job) throw new Error('Job pending tidak ditemukan.');

    await db.pendingJobs.update(jobId, { status: 'SELESAI' });
    await db.repairRecaps.add({
      date: detail.date,
      unitId: job.unitId,
      unitCode: job.unitCode,
      complaint: job.title,
      actionTaken: detail.actionTaken,
      mechanic: detail.mechanic,
      downtimeHours: detail.downtimeHours,
      partsUsed: detail.partsUsed,
      cost: detail.cost,
      status: 'SELESAI',
    });

    const openForUnit = await db.pendingJobs
      .where('unitId')
      .equals(job.unitId)
      .filter((j) => j.id !== jobId && j.status !== 'SELESAI')
      .count();
    if (openForUnit === 0) {
      const unit = await db.units.get(job.unitId);
      if (unit && unit.status === 'PERBAIKAN') {
        await db.units.update(unit.id!, { status: 'STANDBY' });
      }
    }
  });
}

/**
 * Memproses persetujuan cuti dengan validasi status karyawan aktif dan sisa kuota cuti.
 */
export async function decideLeaveRequest(
  leaveId: number,
  decision: 'DISETUJUI' | 'DITOLAK'
): Promise<void> {
  await db.transaction('rw', [db.leaveRequests, db.employees], async () => {
    const req = await db.leaveRequests.get(leaveId);
    if (!req) throw new Error('Pengajuan cuti tidak ditemukan.');
    if (req.status !== 'PENDING') throw new Error('Pengajuan cuti sudah diproses.');

    if (decision === 'DISETUJUI') {
      const emp = await db.employees.get(req.employeeId);
      if (!emp) throw new Error('Karyawan tidak ditemukan.');
      if (emp.status !== 'AKTIF') {
        throw new Error(`Karyawan ${emp.name} sudah berstatus RESIGN.`);
      }
      const remaining = emp.leaveQuota - emp.leaveUsed;
      if (req.days > remaining) {
        throw new Error(
          `Kuota cuti ${emp.name} tidak mencukupi (tersisa ${Math.max(0, remaining)} hari, diminta ${req.days} hari).`
        );
      }
      await db.employees.update(emp.id!, {
        leaveUsed: emp.leaveUsed + req.days,
      });
    }

    await db.leaveRequests.update(leaveId, { status: decision });
  });
}

/**
 * Workshop -> Gudang: Gudang menyetujui permintaan part, otomatis memotong stok dan mencatat History Part Unit.
 */
export async function decidePartRequest(
  requestId: number,
  decision: 'DIKELUARKAN' | 'DITOLAK',
  approverName: string,
  actionDate: string
): Promise<void> {
  await db.transaction('rw', [db.partRequests, db.parts, db.units, db.stockMovements], async () => {
    const req = await db.partRequests.get(requestId);
    if (!req) throw new Error('Permintaan part tidak ditemukan.');
    if (req.status !== 'PENDING') throw new Error('Permintaan part sudah diproses.');

    if (decision === 'DIKELUARKAN') {
      const part = await db.parts.get(req.partId);
      if (!part) throw new Error('Sparepart tidak ditemukan di master gudang.');
      if (part.stockNew < req.qty) {
        throw new Error(`Stok ${part.name} tidak mencukupi (tersedia ${part.stockNew}, diminta ${req.qty}).`);
      }
      const unit = await db.units.get(req.unitId);

      await db.parts.update(part.id!, {
        stockNew: part.stockNew - req.qty,
        updatedAt: actionDate,
      });

      await db.stockMovements.add({
        date: actionDate,
        type: 'OUT',
        condition: 'BARU',
        partId: part.id!,
        partNumber: part.partNumber,
        partName: part.name,
        qty: req.qty,
        unitPrice: part.price,
        unitId: req.unitId,
        unitCode: req.unitCode,
        hmAtInstall: unit?.currentHM,
        mechanic: req.requester,
        refNumber: req.reqNumber,
        notes: `Pengeluaran via Permintaan Part (${req.notes})`,
      });
    }

    await db.partRequests.update(requestId, {
      status: decision,
      approvedBy: approverName,
      approvedDate: actionDate,
    });
  });
}

/**
 * Gudang menerima barang dari PO yang sudah disetujui Finance -> otomatis menambah stok seluruh item & mencatat mutasi IN.
 */
export async function receivePurchaseOrder(poId: number, receiveDate: string): Promise<void> {
  await db.transaction('rw', [db.purchaseOrders, db.parts, db.stockMovements], async () => {
    const po = await db.purchaseOrders.get(poId);
    if (!po) throw new Error('Purchase Order tidak ditemukan.');
    if (po.status !== 'DISETUJUI') {
      throw new Error('Hanya PO berstatus DISETUJUI Finance yang dapat diterima gudang.');
    }

    for (const item of po.items) {
      const part = await db.parts.get(item.partId);
      if (!part) continue;
      await db.parts.update(part.id!, {
        stockNew: part.stockNew + item.qty,
        updatedAt: receiveDate,
      });
      await db.stockMovements.add({
        date: receiveDate,
        type: 'IN',
        condition: 'BARU',
        partId: part.id!,
        partNumber: part.partNumber,
        partName: part.name,
        qty: item.qty,
        unitPrice: item.unitPrice,
        refNumber: po.poNumber,
        notes: `Penerimaan barang PO dari ${po.supplier}`,
      });
    }

    await db.purchaseOrders.update(poId, { status: 'DITERIMA' });
  });
}

/**
 * Mencatat barang bekas copotan unit & menyinkronkan saldo stockUsed master part bila tertaut.
 */
export async function addUsedPartStock(input: Omit<UsedPartStock, 'id'>): Promise<void> {
  await db.transaction('rw', [db.usedPartStocks, db.parts], async () => {
    await db.usedPartStocks.add(input);
    if (input.partId) {
      const part = await db.parts.get(input.partId);
      if (part) {
        await db.parts.update(part.id!, {
          stockUsed: part.stockUsed + input.qty,
          updatedAt: input.removedDate,
        });
      }
    }
  });
}

export async function deleteUsedPartStock(usedStockId: number): Promise<void> {
  await db.transaction('rw', [db.usedPartStocks, db.parts], async () => {
    const rec = await db.usedPartStocks.get(usedStockId);
    if (!rec) return;
    if (rec.partId) {
      const part = await db.parts.get(rec.partId);
      if (part) {
        await db.parts.update(part.id!, {
          stockUsed: Math.max(0, part.stockUsed - rec.qty),
        });
      }
    }
    await db.usedPartStocks.delete(usedStockId);
  });
}

/**
 * Menghapus master part hanya jika tidak sedang dirujuk oleh permintaan part PENDING atau PO aktif.
 */
export async function deletePartSafely(partId: number): Promise<void> {
  await db.transaction('rw', [db.parts, db.partRequests, db.purchaseOrders], async () => {
    const pendingReq = await db.partRequests
      .where('partId')
      .equals(partId)
      .filter((r) => r.status === 'PENDING')
      .first();
    if (pendingReq) {
      throw new Error(`Part masih dipakai Permintaan Part aktif (${pendingReq.reqNumber}).`);
    }
    const openPos = await db.purchaseOrders
      .filter((po) => po.status !== 'DITERIMA' && po.items.some((i) => i.partId === partId))
      .first();
    if (openPos) {
      throw new Error(`Part masih tercantum di PO aktif (${openPos.poNumber}).`);
    }
    await db.parts.delete(partId);
  });
}
