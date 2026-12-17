# Trackline ERP — Heavy Equipment, Workshop, Sparepart, Finance & HR

Sistem ERP operasional alat berat, workshop, gudang sparepart, SPK kebun, keuangan, dan HR berbasis **React 19 + TypeScript + Vite + Tailwind CSS v4 + Dexie (IndexedDB)** yang siap di-host 100% gratis di **GitHub Pages**.

## 20 Modul Terintegrasi

### 1. Gudang, Sparepart & Procurement
1. **Data Part**: Master barang, part number, harga, rak, stok minimal, dan upload foto part (otomatis dikompresi ke WebP).
2. **History Part Setiap Unit**: Pelacakan historis pemakaian sparepart per unit alat berat beserta HM pemasangan & mekanik.
3. **Barang Masuk & Keluar**: Mutasi stok barang baru/bekas yang otomatis memperbarui saldo stok dan history unit.
4. **PO Barang**: Purchase Order multi-item dengan workflow status dan cetak dokumen PO.
5. **List Invoice PO Barang**: Pelacakan tagihan PO yang otomatis terhubung ke Kontrol Hutang.
6. **Stok Barang & Barang Bekas Unit**: Monitoring stok barang baru (indikator kritis) + inventaris barang bekas kanibal/rekondisi per asal unit.

### 2. Workshop & Operasional Unit
7. **Rekap HM**: Pencatatan Hour Meter harian yang otomatis memajukan HM unit dan menghitung jam kerja.
8. **Rekap Hasil Perbaikan Unit**: Riwayat perbaikan, keluhan, tindakan mekanik, downtime, dan biaya.
9. **Rekap Surat Jalan**: Logistik pengiriman antar site/kebun lengkap dengan fitur cetak Surat Jalan.
10. **Rekap Jadwal Servis**: Tracking PM 250/500/1000/2000 otomatis berdasarkan HM unit aktual + aksi selesai servis 1-klik.
11. **Rekap Job Pending**: Daftar pekerjaan tertunda lengkap dengan prioritas & tombol konversi langsung menjadi Hasil Perbaikan.

### 3. Keuangan, Kebun & HR
12. **Cash Request**: Pengajuan dana operasional dengan approval workflow dan cetak form Cash Request.
13. **Rekap SPK Kebun**: Monitoring SPK per afdeling, progres realisasi hektar (Ha), dan nilai kontrak.
14. **Transaksi SH & Project**: Pencatatan arus kas masuk/keluar kategori SH, Project, dan Rental unit.
15. **Form Kontrol Piutang**: Monitoring tagihan klien, jatuh tempo, dan input pembayaran bertahap.
16. **Form Kontrol Hutang**: Monitoring kewajiban vendor (termasuk sinkron otomatis dari Invoice PO) + input pembayaran.
17. **Forecast**: Proyeksi arus kas 4 bulan ke depan menggunakan data piutang, SPK, hutang, cash request, dan komponen tambahan.
18. **Data Karyawan (Masuk & Resign)**: Direktori SDM aktif dan riwayat resign lengkap.
19. **Cuti Karyawan**: Pengajuan cuti yang otomatis memotong kuota tahunan saat disetujui.
20. **Absensi Karyawan (Ijin, Sakit, Alpa)**: Rekap harian & ringkasan agregat absensi per karyawan.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

## Deploy ke GitHub Pages

Repo sudah dilengkapi workflow `.github/workflows/deploy.yml` dan `base: './'` di `vite.config.ts`.
Push ke branch `main`, lalu aktifkan **Settings → Pages → Source: GitHub Actions** di repository GitHub.
