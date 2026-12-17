# Trackline ERP

Sistem ERP berbasis web untuk operasional alat berat, workshop, gudang sparepart, SPK kebun, keuangan, dan HR. Menggunakan arsitektur *local-first* dengan penyimpanan IndexedDB (`Dexie.js`) dan dukungan role-based workflow (`Owner`, `Gudang`, `Workshop`, `Finance`, `HRD`).

**Live Demo:** https://lynxx39.github.io/trackline-erp/

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Storage:** Dexie.js (IndexedDB)
- **Visualisasi & UI:** Recharts, Framer Motion, Lucide React

## Modul Utama (20 Modul)

### Gudang, Sparepart & Procurement
- **Data Part** — Master barang, part number, harga, rak, stok minimal, dan upload foto part (kompresi WebP otomatis).
- **History Part per Unit** — Pelacakan pemakaian sparepart per unit alat berat beserta HM pemasangan dan mekanik.
- **Barang Masuk & Keluar** — Mutasi stok baru/bekas yang otomatis memperbarui saldo stok dan riwayat unit.
- **PO Barang** — Purchase Order multi-item dengan workflow status dan cetak dokumen.
- **List Invoice PO** — Pelacakan tagihan PO yang terhubung ke Kontrol Hutang.
- **Stok & Barang Bekas Unit** — Monitoring stok baru (indikator kritis) dan inventaris barang bekas kanibal/rekondisi.

### Workshop & Operasional Unit
- **Rekap HM** — Pencatatan Hour Meter harian untuk menghitung jam kerja dan progres HM unit.
- **Rekap Hasil Perbaikan** — Riwayat perbaikan, keluhan, tindakan mekanik, downtime, dan biaya.
- **Rekap Surat Jalan** — Logistik pengiriman antar site/kebun lengkap dengan cetak dokumen.
- **Rekap Jadwal Servis** — Tracking PM 250/500/1000/2000 otomatis berdasarkan HM aktual.
- **Rekap Job Pending** — Daftar pekerjaan tertunda dengan prioritas dan konversi langsung ke Hasil Perbaikan.

### Keuangan, Kebun & HR
- **Cash Request** — Pengajuan dana operasional dengan approval workflow dan cetak form.
- **Rekap SPK Kebun** — Monitoring SPK per afdeling, realisasi hektar (Ha), dan nilai kontrak.
- **Transaksi SH & Project** — Pencatatan arus kas masuk/keluar kategori SH, Project, dan Rental unit.
- **Kontrol Piutang & Hutang** — Monitoring tagihan klien, kewajiban vendor (sinkron dari Invoice PO), jatuh tempo, dan pembayaran bertahap.
- **Forecast** — Proyeksi arus kas 4 bulan ke depan berdasarkan piutang, SPK, hutang, dan cash request.
- **Data Karyawan, Cuti & Absensi** — Direktori SDM aktif/resign, pengajuan cuti dengan pemotongan kuota otomatis, dan rekap harian.

## Menjalankan Lokal

```bash
npm install
npm run dev
```

## Build Produksi

```bash
npm run build
npm run preview
```
