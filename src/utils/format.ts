export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthISO(): string {
  return todayISO().slice(0, 7);
}

export function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatDateID(iso: string): string {
  if (!iso) return '-';
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const escapeCell = (val: string | number | null | undefined): string => {
    const raw = val === null || val === undefined ? '' : String(val);
    const safe = raw.replace(/"/g, '""');
    return `"${safe}"`;
  };
  const csvBody = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Kompres foto part yang diunggah user menjadi WebP / JPEG kecil agar ringan di IndexedDB.
 */
export function compressImageFile(file: File, maxDim = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (PNG, JPG, WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Gambar tidak valid atau rusak.'));
      img.onload = () => {
        const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * ratio));
        const height = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const webp = canvas.toDataURL('image/webp', 0.82);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Mencetak dokumen operasional (PO, Surat Jalan, Cash Request) via DOM builder aman tanpa innerHTML.
 */
export function printDocument(opts: {
  docTitle: string;
  docCode: string;
  meta: Array<{ label: string; value: string }>;
  headers: string[];
  rows: Array<Array<string | number>>;
  footerNote?: string;
}): void {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) {
    window.print();
    return;
  }

  const doc = win.document;
  doc.title = `${opts.docTitle} - ${opts.docCode}`;

  const style = doc.createElement('style');
  style.textContent = `
    body { font-family: 'IBM Plex Sans', Arial, sans-serif; color: #18181B; padding: 28px; margin: 0; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #18181B; padding-bottom: 12px; margin-bottom: 18px; }
    .brand { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
    .sub { font-size: 12px; color: #52524E; margin-top: 2px; }
    .code { font-family: 'IBM Plex Mono', monospace; font-size: 14px; font-weight: 600; background: #F2F2EC; padding: 6px 10px; border: 1px solid #DCDCD2; }
    .meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 20px; margin-bottom: 20px; font-size: 13px; }
    .meta-item { display: flex; gap: 8px; }
    .meta-lbl { color: #52524E; min-width: 110px; }
    .meta-val { font-weight: 600; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-bottom: 20px; }
    th, td { border: 1px solid #DCDCD2; padding: 8px 10px; text-align: left; }
    th { background: #F2F2EC; font-weight: 600; }
    .foot { font-size: 12px; color: #52524E; border-top: 1px solid #DCDCD2; padding-top: 12px; margin-top: 12px; }
    .signs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-top: 38px; text-align: center; font-size: 12px; }
    .sign-line { border-top: 1px solid #18181B; margin-top: 48px; padding-top: 6px; }
  `;
  doc.head.appendChild(style);

  const hdr = doc.createElement('div');
  hdr.className = 'hdr';
  const left = doc.createElement('div');
  const brand = doc.createElement('div');
  brand.className = 'brand';
  brand.textContent = `TRACKLINE ERP — ${opts.docTitle.toUpperCase()}`;
  const sub = doc.createElement('div');
  sub.className = 'sub';
  sub.textContent = 'Divisi Operasional Alat Berat, Workshop & Kebun';
  left.appendChild(brand);
  left.appendChild(sub);

  const code = doc.createElement('div');
  code.className = 'code';
  code.textContent = opts.docCode;
  hdr.appendChild(left);
  hdr.appendChild(code);
  doc.body.appendChild(hdr);

  const meta = doc.createElement('div');
  meta.className = 'meta';
  for (const item of opts.meta) {
    const row = doc.createElement('div');
    row.className = 'meta-item';
    const lbl = doc.createElement('span');
    lbl.className = 'meta-lbl';
    lbl.textContent = `${item.label}:`;
    const val = doc.createElement('span');
    val.className = 'meta-val';
    val.textContent = item.value;
    row.appendChild(lbl);
    row.appendChild(val);
    meta.appendChild(row);
  }
  doc.body.appendChild(meta);

  const table = doc.createElement('table');
  const thead = doc.createElement('thead');
  const trHead = doc.createElement('tr');
  for (const h of opts.headers) {
    const th = doc.createElement('th');
    th.textContent = h;
    trHead.appendChild(th);
  }
  thead.appendChild(trHead);
  table.appendChild(thead);

  const tbody = doc.createElement('tbody');
  for (const r of opts.rows) {
    const tr = doc.createElement('tr');
    for (const cell of r) {
      const td = doc.createElement('td');
      td.textContent = String(cell);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  doc.body.appendChild(table);

  if (opts.footerNote) {
    const foot = doc.createElement('div');
    foot.className = 'foot';
    foot.textContent = `Catatan: ${opts.footerNote}`;
    doc.body.appendChild(foot);
  }

  const signs = doc.createElement('div');
  signs.className = 'signs';
  for (const role of ['Dibuat Oleh', 'Diperiksa', 'Disetujui']) {
    const box = doc.createElement('div');
    const line = doc.createElement('div');
    line.className = 'sign-line';
    line.textContent = role;
    box.appendChild(line);
    signs.appendChild(box);
  }
  doc.body.appendChild(signs);

  win.focus();
  setTimeout(() => {
    win.print();
  }, 150);
}
