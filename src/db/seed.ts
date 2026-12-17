import { db } from './database';

function makePartDiagramSvg(code: string, shape: 'filter' | 'seal' | 'bearing' | 'hose' | 'pump'): string {
  let glyph = '';
  if (shape === 'filter') {
    glyph = `<rect x="26" y="18" width="44" height="58" rx="6" fill="#272C34" stroke="#F3F4F6" stroke-width="2.2"/><line x1="34" y1="28" x2="62" y2="28" stroke="#F59E0B" stroke-width="2.5"/><line x1="34" y1="38" x2="62" y2="38" stroke="#9CA3AF" stroke-width="2"/><line x1="34" y1="48" x2="62" y2="48" stroke="#9CA3AF" stroke-width="2"/><line x1="34" y1="58" x2="62" y2="58" stroke="#9CA3AF" stroke-width="2"/>`;
  } else if (shape === 'seal') {
    glyph = `<circle cx="48" cy="46" r="24" fill="none" stroke="#F3F4F6" stroke-width="4.5"/><circle cx="48" cy="46" r="14" fill="none" stroke="#F59E0B" stroke-width="2.5"/>`;
  } else if (shape === 'bearing') {
    glyph = `<circle cx="48" cy="46" r="24" fill="#272C34" stroke="#F3F4F6" stroke-width="2.2"/><circle cx="48" cy="46" r="11" fill="#121417" stroke="#F3F4F6" stroke-width="2.2"/><circle cx="48" cy="28" r="3" fill="#F59E0B"/><circle cx="66" cy="46" r="3" fill="#F59E0B"/><circle cx="48" cy="64" r="3" fill="#F59E0B"/><circle cx="30" cy="46" r="3" fill="#F59E0B"/>`;
  } else if (shape === 'hose') {
    glyph = `<path d="M22 62 C22 30, 74 62, 74 30" fill="none" stroke="#F3F4F6" stroke-width="6.5" stroke-linecap="round"/><rect x="16" y="56" width="12" height="12" rx="2" fill="#F59E0B"/><rect x="68" y="24" width="12" height="12" rx="2" fill="#F59E0B"/>`;
  } else {
    glyph = `<rect x="22" y="28" width="52" height="36" rx="5" fill="#272C34" stroke="#F3F4F6" stroke-width="2.2"/><circle cx="48" cy="46" r="10" fill="#F59E0B"/><rect x="14" y="40" width="8" height="12" fill="#F3F4F6"/><rect x="74" y="40" width="8" height="12" fill="#F3F4F6"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="10" fill="#181B20"/>${glyph}<text x="48" y="88" font-family="monospace" font-size="9" font-weight="bold" fill="#B8BEC7" text-anchor="middle">${code}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function addDays(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function seedDatabase(): Promise<void> {
  const today = getTodayIso();

  const unitIds = await db.units.bulkAdd(
    [
      {
        code: 'EX-01',
        name: 'Excavator PC200-8',
        category: 'Excavator',
        brand: 'Komatsu',
        model: 'PC200-8M0',
        currentHM: 4520,
        siteLocation: 'Afdeling II — Blok B4',
        status: 'OPERASI',
      },
      {
        code: 'EX-02',
        name: 'Excavator ZX210F',
        category: 'Excavator',
        brand: 'Hitachi',
        model: 'ZX210F-5G',
        currentHM: 3890,
        siteLocation: 'Afdeling I — Parit Utama',
        status: 'OPERASI',
      },
      {
        code: 'DZ-01',
        name: 'Bulldozer D65P-12',
        category: 'Bulldozer',
        brand: 'Komatsu',
        model: 'D65P-12E',
        currentHM: 6140,
        siteLocation: 'Workshop Utama',
        status: 'PERBAIKAN',
      },
      {
        code: 'DT-04',
        name: 'Dump Truck FM260JD',
        category: 'Dump Truck',
        brand: 'Hino',
        model: 'FM260JD',
        currentHM: 2910,
        siteLocation: 'Hauling Jalan Poros',
        status: 'OPERASI',
      },
      {
        code: 'MG-01',
        name: 'Motor Grader GD511A',
        category: 'Motor Grader',
        brand: 'Komatsu',
        model: 'GD511A-1',
        currentHM: 5235,
        siteLocation: 'Afdeling III — Blok C1',
        status: 'OPERASI',
      },
      {
        code: 'WL-02',
        name: 'Wheel Loader WA320',
        category: 'Wheel Loader',
        brand: 'Komatsu',
        model: 'WA320-6',
        currentHM: 4105,
        siteLocation: 'Stockpile Batu',
        status: 'STANDBY',
      },
    ],
    { allKeys: true }
  );

  const partIds = await db.parts.bulkAdd(
    [
      {
        partNumber: '6736-51-5142',
        name: 'Filter Oli Mesin Komatsu',
        category: 'Filter',
        unitMeasure: 'PCS',
        price: 385000,
        stockNew: 14,
        minStock: 6,
        stockUsed: 0,
        rackLocation: 'RAK-A1',
        photoDataUrl: makePartDiagramSvg('6736-51', 'filter'),
        updatedAt: today,
      },
      {
        partNumber: '600-319-3610',
        name: 'Fuel Filter Cartridge',
        category: 'Filter',
        unitMeasure: 'PCS',
        price: 420000,
        stockNew: 4,
        minStock: 6,
        stockUsed: 0,
        rackLocation: 'RAK-A2',
        photoDataUrl: makePartDiagramSvg('600-319', 'filter'),
        updatedAt: today,
      },
      {
        partNumber: '20Y-60-31121',
        name: 'Hydraulic Return Filter',
        category: 'Hidrolik',
        unitMeasure: 'PCS',
        price: 890000,
        stockNew: 5,
        minStock: 3,
        stockUsed: 0,
        rackLocation: 'RAK-B1',
        photoDataUrl: makePartDiagramSvg('20Y-60', 'filter'),
        updatedAt: today,
      },
      {
        partNumber: '707-99-57220',
        name: 'Seal Kit Boom Cylinder PC200',
        category: 'Seal & Gasket',
        unitMeasure: 'SET',
        price: 1650000,
        stockNew: 2,
        minStock: 3,
        stockUsed: 1,
        rackLocation: 'RAK-C3',
        photoDataUrl: makePartDiagramSvg('707-99', 'seal'),
        updatedAt: today,
      },
      {
        partNumber: '20Y-27-11561',
        name: 'Bearing Final Drive PC200',
        category: 'Undercarriage',
        unitMeasure: 'PCS',
        price: 2450000,
        stockNew: 3,
        minStock: 2,
        stockUsed: 1,
        rackLocation: 'RAK-D1',
        photoDataUrl: makePartDiagramSvg('20Y-27', 'bearing'),
        updatedAt: today,
      },
      {
        partNumber: '07095-20418',
        name: 'Hose Hydraulic 3/4" High Pressure',
        category: 'Hidrolik',
        unitMeasure: 'BTG',
        price: 780000,
        stockNew: 8,
        minStock: 4,
        stockUsed: 2,
        rackLocation: 'RAK-B4',
        photoDataUrl: makePartDiagramSvg('07095', 'hose'),
        updatedAt: today,
      },
      {
        partNumber: '6207-71-1130',
        name: 'Supply Pump Assy SAA6D107',
        category: 'Engine',
        unitMeasure: 'UNIT',
        price: 12800000,
        stockNew: 1,
        minStock: 1,
        stockUsed: 1,
        rackLocation: 'RAK-E1',
        photoDataUrl: makePartDiagramSvg('6207-71', 'pump'),
        updatedAt: today,
      },
      {
        partNumber: '14X-30-14100',
        name: 'Track Roller Assy D65P',
        category: 'Undercarriage',
        unitMeasure: 'PCS',
        price: 3150000,
        stockNew: 2,
        minStock: 4,
        stockUsed: 2,
        rackLocation: 'RAK-D4',
        photoDataUrl: makePartDiagramSvg('14X-30', 'bearing'),
        updatedAt: today,
      },
      {
        partNumber: '4654791',
        name: 'Air Filter Outer ZX210',
        category: 'Filter',
        unitMeasure: 'PCS',
        price: 640000,
        stockNew: 6,
        minStock: 3,
        stockUsed: 0,
        rackLocation: 'RAK-A4',
        photoDataUrl: makePartDiagramSvg('465479', 'filter'),
        updatedAt: today,
      },
      {
        partNumber: '15607-2190',
        name: 'Oil Filter Hino FM260',
        category: 'Filter',
        unitMeasure: 'PCS',
        price: 215000,
        stockNew: 12,
        minStock: 5,
        stockUsed: 0,
        rackLocation: 'RAK-A5',
        photoDataUrl: makePartDiagramSvg('15607', 'filter'),
        updatedAt: today,
      },
    ],
    { allKeys: true }
  );

  await db.stockMovements.bulkAdd([
    {
      date: addDays(today, -12),
      type: 'IN',
      condition: 'BARU',
      partId: partIds[0],
      partNumber: '6736-51-5142',
      partName: 'Filter Oli Mesin Komatsu',
      qty: 10,
      unitPrice: 385000,
      refNumber: 'PO-2026-081',
      notes: 'Penerimaan gudang dari PT Traktor Nusantara',
    },
    {
      date: addDays(today, -7),
      type: 'OUT',
      condition: 'BARU',
      partId: partIds[3],
      partNumber: '707-99-57220',
      partName: 'Seal Kit Boom Cylinder PC200',
      qty: 1,
      unitPrice: 1650000,
      unitId: unitIds[0],
      unitCode: 'EX-01',
      hmAtInstall: 4480,
      mechanic: 'Rizky Pratama',
      refNumber: 'WO-2026-109',
      notes: 'Ganti seal boom cylinder kiri bocor halus',
    },
    {
      date: addDays(today, -4),
      type: 'OUT',
      condition: 'BARU',
      partId: partIds[5],
      partNumber: '07095-20418',
      partName: 'Hose Hydraulic 3/4" High Pressure',
      qty: 2,
      unitPrice: 780000,
      unitId: unitIds[1],
      unitCode: 'EX-02',
      hmAtInstall: 3860,
      mechanic: 'Dedi Kurniawan',
      refNumber: 'WO-2026-114',
      notes: 'Penggantian hose arm pecah di Afdeling I',
    },
    {
      date: addDays(today, -2),
      type: 'OUT',
      condition: 'BARU',
      partId: partIds[7],
      partNumber: '14X-30-14100',
      partName: 'Track Roller Assy D65P',
      qty: 2,
      unitPrice: 3150000,
      unitId: unitIds[2],
      unitCode: 'DZ-01',
      hmAtInstall: 6135,
      mechanic: 'Rizky Pratama',
      refNumber: 'WO-2026-118',
      notes: 'Penggantian roller sisi kanan aus',
    },
    {
      date: addDays(today, -1),
      type: 'OUT',
      condition: 'BARU',
      partId: partIds[9],
      partNumber: '15607-2190',
      partName: 'Oil Filter Hino FM260',
      qty: 2,
      unitPrice: 215000,
      unitId: unitIds[3],
      unitCode: 'DT-04',
      hmAtInstall: 2905,
      mechanic: 'Hendra Wijaya',
      refNumber: 'WO-2026-120',
      notes: 'Servis berkala oli & filter DT-04',
    },
  ]);

  await db.usedPartStocks.bulkAdd([
    {
      partId: partIds[6],
      partNumber: '6207-71-1130',
      partName: 'Supply Pump Assy SAA6D107',
      sourceUnitId: unitIds[0],
      sourceUnitCode: 'EX-01',
      condition: 'REKONDISI',
      qty: 1,
      rackLocation: 'BKS-01',
      removedDate: addDays(today, -20),
      notes: 'Sudah kalibrasi ulang, layak cadangan darurat',
    },
    {
      partId: partIds[7],
      partNumber: '14X-30-14100',
      partName: 'Track Roller Assy D65P',
      sourceUnitId: unitIds[2],
      sourceUnitCode: 'DZ-01',
      condition: 'LAYAK_PAKAI',
      qty: 2,
      rackLocation: 'BKS-04',
      removedDate: addDays(today, -2),
      notes: 'Seal masih bagus, ketebalan flange ~65%',
    },
    {
      partId: partIds[5],
      partNumber: '07095-20418',
      partName: 'Hose Hydraulic 3/4" High Pressure',
      sourceUnitId: unitIds[1],
      sourceUnitCode: 'EX-02',
      condition: 'SCRAP',
      qty: 2,
      rackLocation: 'BKS-SCRAP',
      removedDate: addDays(today, -4),
      notes: 'Fitting masih bisa dilepas untuk kanibal clamp',
    },
    {
      partId: partIds[4],
      partNumber: '20Y-27-11561',
      partName: 'Bearing Final Drive PC200',
      sourceUnitId: unitIds[0],
      sourceUnitCode: 'EX-01',
      condition: 'LAYAK_PAKAI',
      qty: 1,
      rackLocation: 'BKS-02',
      removedDate: addDays(today, -35),
      notes: 'Copotan overhaul sebelumnya, tidak ada pitting',
    },
  ]);

  const poIds = await db.purchaseOrders.bulkAdd(
    [
      {
        poNumber: 'PO-2026-088',
        date: addDays(today, -10),
        supplier: 'PT United Tractors Parts',
        status: 'DITERIMA',
        items: [
          { partId: partIds[0], partNumber: '6736-51-5142', partName: 'Filter Oli Mesin Komatsu', qty: 10, unitPrice: 385000 },
          { partId: partIds[2], partNumber: '20Y-60-31121', partName: 'Hydraulic Return Filter', qty: 4, unitPrice: 890000 },
        ],
        total: 7410000,
        notes: 'Pengadaan rutin stok filter PM 250/500',
      },
      {
        poNumber: 'PO-2026-091',
        date: addDays(today, -3),
        supplier: 'CV Karya Mandiri Hidrolik',
        status: 'DISETUJUI',
        items: [
          { partId: partIds[3], partNumber: '707-99-57220', partName: 'Seal Kit Boom Cylinder PC200', qty: 4, unitPrice: 1650000 },
          { partId: partIds[7], partNumber: '14X-30-14100', partName: 'Track Roller Assy D65P', qty: 6, unitPrice: 3150000 },
        ],
        total: 25500000,
        notes: 'Prioritas perbaikan DZ-01 & stok kritis seal kit',
      },
      {
        poNumber: 'PO-2026-093',
        date: today,
        supplier: 'PT Indo Diesel Sejahtera',
        status: 'DIAJUKAN',
        items: [
          { partId: partIds[1], partNumber: '600-319-3610', partName: 'Fuel Filter Cartridge', qty: 12, unitPrice: 420000 },
        ],
        total: 5040000,
        notes: 'Menunggu approval Finance',
      },
    ],
    { allKeys: true }
  );

  const poInvIds = await db.poInvoices.bulkAdd(
    [
      {
        invoiceNumber: 'INV-UTP-26088',
        poId: poIds[0],
        poNumber: 'PO-2026-088',
        supplier: 'PT United Tractors Parts',
        invoiceDate: addDays(today, -9),
        dueDate: addDays(today, 21),
        amount: 7410000,
        paidAmount: 7410000,
        status: 'LUNAS',
        notes: 'Lunas via transfer Mandiri',
      },
      {
        invoiceNumber: 'INV-KMH-26091',
        poId: poIds[1],
        poNumber: 'PO-2026-091',
        supplier: 'CV Karya Mandiri Hidrolik',
        invoiceDate: addDays(today, -2),
        dueDate: addDays(today, 12),
        amount: 25500000,
        paidAmount: 10000000,
        status: 'SEBAGIAN',
        notes: 'DP 10 juta dibayar, sisa termin 14 hari',
      },
    ],
    { allKeys: true }
  );

  await db.hmRecaps.bulkAdd([
    {
      date: addDays(today, -2),
      unitId: unitIds[0],
      unitCode: 'EX-01',
      operator: 'Bambang Sutrisno',
      hmStart: 4504,
      hmEnd: 4512,
      hoursWorked: 8,
      fuelLiters: 145,
      location: 'Afdeling II — Blok B4',
      notes: 'Cuci parit batas blok',
    },
    {
      date: addDays(today, -1),
      unitId: unitIds[0],
      unitCode: 'EX-01',
      operator: 'Bambang Sutrisno',
      hmStart: 4512,
      hmEnd: 4520,
      hoursWorked: 8,
      fuelLiters: 152,
      location: 'Afdeling II — Blok B4',
      notes: 'Lanjut pembuatan tanggul jalan',
    },
    {
      date: addDays(today, -1),
      unitId: unitIds[1],
      unitCode: 'EX-02',
      operator: 'Slamet Riyadi',
      hmStart: 3881,
      hmEnd: 3890,
      hoursWorked: 9,
      fuelLiters: 168,
      location: 'Afdeling I — Parit Utama',
      notes: 'Normalisasi saluran primer',
    },
    {
      date: addDays(today, -1),
      unitId: unitIds[3],
      unitCode: 'DT-04',
      operator: 'Agus Setiawan',
      hmStart: 2902,
      hmEnd: 2910,
      hoursWorked: 8,
      fuelLiters: 95,
      location: 'Hauling Jalan Poros',
      notes: 'Angkut sirtu 14 ritase',
    },
    {
      date: today,
      unitId: unitIds[4],
      unitCode: 'MG-01',
      operator: 'Yudi Hartono',
      hmStart: 5228,
      hmEnd: 5235,
      hoursWorked: 7,
      fuelLiters: 110,
      location: 'Afdeling III — Blok C1',
      notes: 'Grading & perataan jalan produksi',
    },
  ]);

  await db.repairRecaps.bulkAdd([
    {
      date: addDays(today, -7),
      unitId: unitIds[0],
      unitCode: 'EX-01',
      complaint: 'Rembesan oli di seal boom cylinder kiri',
      actionTaken: 'Bongkar cylinder & ganti seal kit baru, bleeding hidrolik',
      mechanic: 'Rizky Pratama',
      downtimeHours: 5.5,
      partsUsed: 'Seal Kit Boom Cylinder PC200 (1 set)',
      cost: 2150000,
      status: 'SELESAI',
    },
    {
      date: addDays(today, -4),
      unitId: unitIds[1],
      unitCode: 'EX-02',
      complaint: 'Hose hidrolik arm pecah saat loading',
      actionTaken: 'Penggantian 2 batang hose 3/4" & top up oli ISO VG 46',
      mechanic: 'Dedi Kurniawan',
      downtimeHours: 3,
      partsUsed: 'Hose Hydraulic 3/4" (2 btg)',
      cost: 1960000,
      status: 'SELESAI',
    },
    {
      date: addDays(today, -2),
      unitId: unitIds[2],
      unitCode: 'DZ-01',
      complaint: 'Track roller kanan macet & bunyi kasar',
      actionTaken: 'Ganti 2 unit track roller assy + cek ketegangan track',
      mechanic: 'Rizky Pratama',
      downtimeHours: 10,
      partsUsed: 'Track Roller Assy D65P (2 pcs)',
      cost: 6850000,
      status: 'MONITORING',
    },
  ]);

  await db.deliveryNotes.bulkAdd([
    {
      sjNumber: 'SJ-2026-041',
      date: addDays(today, -4),
      destination: 'Site Afdeling I — Parit Utama',
      sender: 'Gudang Pusat Workshop',
      receiver: 'Dedi Kurniawan (Mekanik)',
      driver: 'Supriadi',
      vehiclePlate: 'KH 8421 AB',
      itemsSummary: '2 btg Hose Hydraulic 3/4", 2 pail Oli Hidrolik ISO VG 46',
      status: 'DITERIMA',
    },
    {
      sjNumber: 'SJ-2026-042',
      date: today,
      destination: 'Site Afdeling III — Blok C1',
      sender: 'Gudang Pusat Workshop',
      receiver: 'Yudi Hartono',
      driver: 'Supriadi',
      vehiclePlate: 'KH 8421 AB',
      itemsSummary: 'Cutting Edge Motor Grader (2 set), Baut Plow 5/8" (24 pcs)',
      status: 'DIKIRIM',
    },
  ]);

  await db.serviceSchedules.bulkAdd([
    {
      unitId: unitIds[0],
      unitCode: 'EX-01',
      serviceType: 'PM 250',
      intervalHM: 250,
      lastServiceHM: 4250,
      nextServiceHM: 4500, // current 4520 -> OVERDUE!
      lastServiceDate: addDays(today, -32),
      notes: 'Ganti oli mesin, filter oli, filter solar & cek grease swing',
    },
    {
      unitId: unitIds[1],
      unitCode: 'EX-02',
      serviceType: 'PM 500',
      intervalHM: 500,
      lastServiceHM: 3420,
      nextServiceHM: 3920, // current 3890 -> sisa 30 HM (Segera)
      lastServiceDate: addDays(today, -45),
      notes: 'Siapkan filter hidrolik & fuel filter',
    },
    {
      unitId: unitIds[2],
      unitCode: 'DZ-01',
      serviceType: 'PM 1000',
      intervalHM: 1000,
      lastServiceHM: 5200,
      nextServiceHM: 6200,
      lastServiceDate: addDays(today, -60),
      notes: 'Cek oli final drive & transmisi sekalian perbaikan undercarriage',
    },
    {
      unitId: unitIds[3],
      unitCode: 'DT-04',
      serviceType: 'PM 250',
      intervalHM: 250,
      lastServiceHM: 2905,
      nextServiceHM: 3155,
      lastServiceDate: addDays(today, -1),
      notes: 'Servis berkala baru selesai',
    },
    {
      unitId: unitIds[4],
      unitCode: 'MG-01',
      serviceType: 'PM 500',
      intervalHM: 500,
      lastServiceHM: 4750,
      nextServiceHM: 5250, // current 5235 -> sisa 15 HM
      lastServiceDate: addDays(today, -40),
      notes: 'Cek circle drive & blade bushing',
    },
  ]);

  await db.pendingJobs.bulkAdd([
    {
      createdDate: addDays(today, -3),
      unitId: unitIds[2],
      unitCode: 'DZ-01',
      title: 'Ganti idlers depan & tensioner spring kiri',
      priority: 'TINGGI',
      blocker: 'Menunggu pengiriman sparepart PO-2026-091 tiba di site',
      assignedTo: 'Rizky Pratama',
      targetDate: addDays(today, 2),
      status: 'PROSES',
    },
    {
      createdDate: addDays(today, -5),
      unitId: unitIds[0],
      unitCode: 'EX-01',
      title: 'Overhaul motor wiper & tambah lampu kerja LED kabin',
      priority: 'SEDANG',
      blocker: 'Unit masih dipakai kejar target cuci parit blok B4',
      assignedTo: 'Hendra Wijaya',
      targetDate: addDays(today, 4),
      status: 'PENDING',
    },
    {
      createdDate: addDays(today, -1),
      unitId: unitIds[5],
      unitCode: 'WL-02',
      title: 'Perbaikan kebocoran kompresor AC kabin',
      priority: 'RENDAH',
      blocker: 'Menunggu teknisi AC dari kota',
      assignedTo: 'Dedi Kurniawan',
      targetDate: addDays(today, 6),
      status: 'PENDING',
    },
  ]);

  await db.cashRequests.bulkAdd([
    {
      crNumber: 'CR-2026-051',
      date: addDays(today, -5),
      requester: 'Rizky Pratama',
      division: 'Workshop',
      category: 'Pembelian Part',
      description: 'Beli baut high tensile, lem gasket & kawat las darurat DZ-01',
      amount: 1850000,
      status: 'DISETUJUI',
    },
    {
      crNumber: 'CR-2026-052',
      date: addDays(today, -1),
      requester: 'Slamet Riyadi',
      division: 'Operasional Unit',
      category: 'BBM & Pelumas',
      description: 'Tambahan solar eceran genset camp & pompa air site',
      amount: 3200000,
      status: 'PENDING',
    },
    {
      crNumber: 'CR-2026-053',
      date: today,
      requester: 'Ahmad Fauzi',
      division: 'Kebun',
      category: 'Operasional Lapangan',
      description: 'Biaya mobilisasi tim survey SPK Afdeling III',
      amount: 1450000,
      status: 'PENDING',
    },
  ]);

  await db.spkKebun.bulkAdd([
    {
      spkNumber: 'SPK-KBN-2026-014',
      afdeling: 'Afdeling I',
      contractorOrTeam: 'Tim Internal Trackline A',
      workType: 'Normalisasi Parit Primer & Tanggul',
      targetHa: 45,
      realizedHa: 36,
      contractValue: 135000000,
      startDate: addDays(today, -25),
      endDate: addDays(today, 15),
      status: 'AKTIF',
    },
    {
      spkNumber: 'SPK-KBN-2026-017',
      afdeling: 'Afdeling II',
      contractorOrTeam: 'Tim Internal Trackline B',
      workType: 'Stacking & Ripping Replanting Blok B4',
      targetHa: 60,
      realizedHa: 42,
      contractValue: 210000000,
      startDate: addDays(today, -18),
      endDate: addDays(today, 22),
      status: 'AKTIF',
    },
    {
      spkNumber: 'SPK-KBN-2026-011',
      afdeling: 'Afdeling IV',
      contractorOrTeam: 'Mitra Karya Sawit',
      workType: 'Perkerasan Jalan Koleksi (Sirtu)',
      targetHa: 28,
      realizedHa: 28,
      contractValue: 98000000,
      startDate: addDays(today, -45),
      endDate: addDays(today, -5),
      status: 'SELESAI',
    },
  ]);

  await db.shProjectTx.bulkAdd([
    {
      date: addDays(today, -8),
      refCode: 'TRX-SH-210',
      category: 'PROJECT',
      projectName: 'Proyek Replanting Afdeling II',
      direction: 'MASUK',
      amount: 85000000,
      description: 'Pencairan termin progress 50% SPK-KBN-2026-017',
    },
    {
      date: addDays(today, -6),
      refCode: 'TRX-SH-211',
      category: 'SH',
      projectName: 'Setoran Sharing Hasil Unit EX-02',
      direction: 'KELUAR',
      amount: 18500000,
      description: 'Bagi hasil pemilik unit periode bulan lalu',
    },
    {
      date: addDays(today, -3),
      refCode: 'TRX-SH-212',
      category: 'RENTAL',
      projectName: 'Rental Harian Motor Grader MG-01',
      direction: 'MASUK',
      amount: 32000000,
      description: 'Tagihan sewa 80 HM @ Rp 400.000',
    },
    {
      date: addDays(today, -1),
      refCode: 'TRX-SH-213',
      category: 'PROJECT',
      projectName: 'Mobilisasi Sirtu Jalan Poros',
      direction: 'KELUAR',
      amount: 14200000,
      description: 'Pembelian material batu & solar angkut DT-04',
    },
  ]);

  await db.receivables.bulkAdd([
    {
      invoiceNo: 'AR-2026-031',
      clientName: 'PT Sawit Borneo Lestari',
      description: 'Termin 1 Pekerjaan Normalisasi Parit Afdeling I',
      issueDate: addDays(today, -14),
      dueDate: addDays(today, 16),
      amount: 95000000,
      paidAmount: 45000000,
      status: 'SEBAGIAN',
    },
    {
      invoiceNo: 'AR-2026-034',
      clientName: 'PT Agro Nusantara Raya',
      description: 'Tagihan Sewa Alat Berat EX-01 & MG-01 Periode I',
      issueDate: addDays(today, -5),
      dueDate: addDays(today, 25),
      amount: 64000000,
      paidAmount: 0,
      status: 'BELUM_BAYAR',
    },
    {
      invoiceNo: 'AR-2026-028',
      clientName: 'Koperasi Tani Makmur',
      description: 'Perkerasan Jalan Koleksi Afdeling IV (Lunas)',
      issueDate: addDays(today, -30),
      dueDate: addDays(today, -2),
      amount: 48000000,
      paidAmount: 48000000,
      status: 'LUNAS',
    },
  ]);

  await db.payables.bulkAdd([
    {
      refNo: 'INV-UTP-26088',
      vendorName: 'PT United Tractors Parts',
      sourcePoInvoiceId: poInvIds[0],
      description: 'Tagihan PO PO-2026-088 (2 item)',
      issueDate: addDays(today, -9),
      dueDate: addDays(today, 21),
      amount: 7410000,
      paidAmount: 7410000,
      status: 'LUNAS',
    },
    {
      refNo: 'INV-KMH-26091',
      vendorName: 'CV Karya Mandiri Hidrolik',
      sourcePoInvoiceId: poInvIds[1],
      description: 'Tagihan PO PO-2026-091 (2 item)',
      issueDate: addDays(today, -2),
      dueDate: addDays(today, 12),
      amount: 25500000,
      paidAmount: 10000000,
      status: 'SEBAGIAN',
    },
    {
      refNo: 'AP-BBM-2026-19',
      vendorName: 'PT Energi Solar Kalimantan',
      description: 'Supply BBM Bio Solar Industri 5.000 Liter',
      issueDate: addDays(today, -4),
      dueDate: addDays(today, 10),
      amount: 47500000,
      paidAmount: 0,
      status: 'BELUM_BAYAR',
    },
  ]);

  const monthBase = today.slice(0, 7);
  await db.forecastManual.bulkAdd([
    {
      monthKey: monthBase,
      label: 'Proyeksi Gaji & Tunjangan Karyawan',
      direction: 'KELUAR',
      amount: 46000000,
    },
    {
      monthKey: monthBase,
      label: 'Estimasi Termin Progres SPK Afdeling II',
      direction: 'MASUK',
      amount: 70000000,
    },
  ]);

  const empIds = await db.employees.bulkAdd(
    [
      {
        nik: 'TL-001',
        name: 'Rizky Pratama',
        role: 'Kepala Mekanik',
        division: 'Workshop',
        joinDate: '2023-03-10',
        phone: '0812-5410-2211',
        status: 'AKTIF',
        leaveQuota: 12,
        leaveUsed: 3,
      },
      {
        nik: 'TL-002',
        name: 'Dedi Kurniawan',
        role: 'Mekanik Senior Hidrolik',
        division: 'Workshop',
        joinDate: '2023-08-15',
        phone: '0813-4822-9104',
        status: 'AKTIF',
        leaveQuota: 12,
        leaveUsed: 2,
      },
      {
        nik: 'TL-003',
        name: 'Hendra Wijaya',
        role: 'Mekanik Elektrik & AC',
        division: 'Workshop',
        joinDate: '2024-02-01',
        phone: '0852-9100-3341',
        status: 'AKTIF',
        leaveQuota: 12,
        leaveUsed: 1,
      },
      {
        nik: 'TL-004',
        name: 'Siti Rahmawati',
        role: 'Admin Gudang Sparepart',
        division: 'Gudang',
        joinDate: '2023-05-20',
        phone: '0812-7741-8890',
        status: 'AKTIF',
        leaveQuota: 12,
        leaveUsed: 4,
      },
      {
        nik: 'TL-005',
        name: 'Bambang Sutrisno',
        role: 'Operator Excavator EX-01',
        division: 'Operasional Unit',
        joinDate: '2022-11-04',
        phone: '0813-5521-7712',
        status: 'AKTIF',
        leaveQuota: 12,
        leaveUsed: 2,
      },
      {
        nik: 'TL-006',
        name: 'Slamet Riyadi',
        role: 'Operator Excavator EX-02',
        division: 'Operasional Unit',
        joinDate: '2023-01-12',
        phone: '0821-8891-4410',
        status: 'AKTIF',
        leaveQuota: 12,
        leaveUsed: 5,
      },
      {
        nik: 'TL-007',
        name: 'Agus Setiawan',
        role: 'Driver Dump Truck DT-04',
        division: 'Operasional Unit',
        joinDate: '2024-06-03',
        phone: '0853-4119-0092',
        status: 'AKTIF',
        leaveQuota: 12,
        leaveUsed: 0,
      },
      {
        nik: 'TL-008',
        name: 'Ahmad Fauzi',
        role: 'Pengawas SPK Kebun',
        division: 'Kebun',
        joinDate: '2023-09-18',
        phone: '0812-6672-1934',
        status: 'AKTIF',
        leaveQuota: 12,
        leaveUsed: 1,
      },
      {
        nik: 'TL-009',
        name: 'Nadia Kusuma',
        role: 'Staff Finance & AR/AP',
        division: 'Finance & Admin',
        joinDate: '2023-04-01',
        phone: '0811-5022-8110',
        status: 'AKTIF',
        leaveQuota: 12,
        leaveUsed: 2,
      },
      {
        nik: 'TL-010',
        name: 'Fajar Nugroho',
        role: 'Helper Gudang',
        division: 'Gudang',
        joinDate: '2024-01-10',
        phone: '0852-1188-4490',
        status: 'RESIGN',
        resignDate: addDays(today, -22),
        resignReason: 'Pindah domisili mengikuti keluarga',
        leaveQuota: 12,
        leaveUsed: 3,
      },
    ],
    { allKeys: true }
  );

  await db.leaveRequests.bulkAdd([
    {
      employeeId: empIds[4],
      employeeName: 'Bambang Sutrisno',
      division: 'Operasional Unit',
      startDate: addDays(today, 5),
      endDate: addDays(today, 7),
      days: 3,
      reason: 'Acara keluarga di Samarinda',
      status: 'PENDING',
    },
    {
      employeeId: empIds[1],
      employeeName: 'Dedi Kurniawan',
      division: 'Workshop',
      startDate: addDays(today, -15),
      endDate: addDays(today, -14),
      days: 2,
      reason: 'Cuti tahunan rutin',
      status: 'DISETUJUI',
    },
  ]);

  await db.attendanceRecords.bulkAdd([
    {
      date: addDays(today, -3),
      employeeId: empIds[6],
      employeeName: 'Agus Setiawan',
      division: 'Operasional Unit',
      status: 'SAKIT',
      notes: 'Demam, istirahat 1 hari (surat klinik site)',
    },
    {
      date: addDays(today, -2),
      employeeId: empIds[2],
      employeeName: 'Hendra Wijaya',
      division: 'Workshop',
      status: 'IJIN',
      notes: 'Urus perpanjangan SIM B2 di kota',
    },
    {
      date: addDays(today, -1),
      employeeId: empIds[5],
      employeeName: 'Slamet Riyadi',
      division: 'Operasional Unit',
      status: 'IJIN',
      notes: 'Ijin setengah hari urusan keluarga',
    },
  ]);

  await db.partRequests.bulkAdd([
    {
      reqNumber: 'REQ-2026-031',
      date: addDays(today, -1),
      unitId: unitIds[0],
      unitCode: 'EX-01',
      partId: partIds[0],
      partNumber: '6736-51-5142',
      partName: 'Filter Oli Mesin Komatsu',
      qty: 2,
      requester: 'Rizky Pratama',
      notes: 'Persiapan servis berkala PM 250 EX-01',
      status: 'PENDING',
    },
    {
      reqNumber: 'REQ-2026-032',
      date: today,
      unitId: unitIds[1],
      unitCode: 'EX-02',
      partId: partIds[2],
      partNumber: '20Y-60-31121',
      partName: 'Hydraulic Return Filter',
      qty: 1,
      requester: 'Dedi Kurniawan',
      notes: 'Kebutuhan servis PM 500 EX-02',
      status: 'PENDING',
    },
  ]);
}

let seedingPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedingPromise) {
    return seedingPromise;
  }
  seedingPromise = (async () => {
    const units = await db.units.toArray();
    const hasDuplicateCodes = new Set(units.map((u) => u.code)).size < units.length;
    if (units.length === 0 || hasDuplicateCodes) {
      await resetDemoData();
      return;
    }
    const reqCount = await db.partRequests.count();
    if (reqCount === 0 && units.length > 0) {
      const parts = await db.parts.toArray();
      if (parts.length > 0) {
        const today = getTodayIso();
        await db.partRequests.add({
          reqNumber: 'REQ-2026-031',
          date: today,
          unitId: units[0].id!,
          unitCode: units[0].code,
          partId: parts[0].id!,
          partNumber: parts[0].partNumber,
          partName: parts[0].name,
          qty: 1,
          requester: 'Rizky Pratama',
          notes: 'Persiapan servis berkala unit',
          status: 'PENDING',
        });
      }
    }
  })().finally(() => {
    seedingPromise = null;
  });
  return seedingPromise;
}

export async function resetDemoData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.units,
      db.parts,
      db.stockMovements,
      db.usedPartStocks,
      db.purchaseOrders,
      db.poInvoices,
      db.hmRecaps,
      db.repairRecaps,
      db.deliveryNotes,
      db.serviceSchedules,
      db.pendingJobs,
      db.cashRequests,
      db.spkKebun,
      db.shProjectTx,
      db.receivables,
      db.payables,
      db.forecastManual,
      db.employees,
      db.leaveRequests,
      db.attendanceRecords,
      db.partRequests,
    ],
    async () => {
      await Promise.all([
        db.units.clear(),
        db.parts.clear(),
        db.stockMovements.clear(),
        db.usedPartStocks.clear(),
        db.purchaseOrders.clear(),
        db.poInvoices.clear(),
        db.hmRecaps.clear(),
        db.repairRecaps.clear(),
        db.deliveryNotes.clear(),
        db.serviceSchedules.clear(),
        db.pendingJobs.clear(),
        db.cashRequests.clear(),
        db.spkKebun.clear(),
        db.shProjectTx.clear(),
        db.receivables.clear(),
        db.payables.clear(),
        db.forecastManual.clear(),
        db.employees.clear(),
        db.leaveRequests.clear(),
        db.attendanceRecords.clear(),
        db.partRequests.clear(),
      ]);
      await seedDatabase();
    }
  );
}
