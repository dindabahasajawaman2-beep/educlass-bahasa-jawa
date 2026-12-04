import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import JSZip from 'jszip';

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, any>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportToCsv(filename: string, rows: Record<string, any>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportToPdfTable(
  filename: string,
  title: string,
  subtitle: string,
  columns: string[],
  rows: (string | number)[][]
) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(14);
  doc.setTextColor(15, 37, 68);
  doc.text('EDUCLASS BAHASA JAWA — Sinau Basa, Nguri-uri Budaya', 14, 15);
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  doc.text(title, 14, 22);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle, 14, 28);

  autoTable(doc, {
    startY: 34,
    head: [columns],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [15, 37, 68], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportWordDocument(filename: string, title: string, bodyHtmlOrText: string) {
  const html = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word'>
      <head><meta charset='utf-8'><title>${title}</title></head>
      <body style="font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6;">
        <h2 style="color:#0F2544;">EDUCLASS BAHASA JAWA</h2>
        <h3>${title}</h3>
        <div style="white-space: pre-wrap;">${bodyHtmlOrText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
      </body>
    </html>`;
  const blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' });
  triggerBlobDownload(blob, filename.endsWith('.doc') ? filename : `${filename}.doc`);
}

export async function parseStudentSpreadsheet(file: File): Promise<
  Array<{ nis: string; fullName: string; absenNumber: number; email: string; phone: string }>
> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[firstSheet], { defval: '' });

  return rawRows
    .map((r, idx) => {
      const normalized: Record<string, any> = {};
      Object.keys(r).forEach((k) => {
        normalized[k.trim().toLowerCase()] = r[k];
      });
      const fullName = String(
        normalized['nama lengkap'] || normalized['nama'] || normalized['full_name'] || normalized['name'] || ''
      ).trim();
      const nis = String(normalized['nis/nisn'] || normalized['nisn'] || normalized['nis'] || '').trim();
      const absen = Number(
        normalized['no absen'] || normalized['nomor absen'] || normalized['absen'] || idx + 1
      );
      const email = String(normalized['email'] || normalized['surel'] || '').trim();
      const phone = String(normalized['kontak'] || normalized['telepon'] || normalized['no hp'] || normalized['phone'] || '').trim();
      return {
        nis,
        fullName,
        absenNumber: Number.isFinite(absen) && absen > 0 ? Math.floor(absen) : idx + 1,
        email,
        phone,
      };
    })
    .filter((row) => row.fullName.length > 0);
}

export async function downloadSubmissionsAsZip(
  zipFilename: string,
  items: Array<{ studentName: string; fileName?: string; fileDataUrl?: string; textAnswer?: string }>
) {
  const zip = new JSZip();
  let count = 0;
  for (const item of items) {
    const safeStudent = item.studentName.replace(/[^a-zA-Z0-9_\- ]/g, '').trim() || 'Murid';
    if (item.fileDataUrl && item.fileName) {
      const base64Part = item.fileDataUrl.split(',')[1];
      if (base64Part) {
        zip.file(`${safeStudent}_${item.fileName}`, base64Part, { base64: true });
        count++;
      }
    } else if (item.textAnswer) {
      zip.file(`${safeStudent}_jawaban.txt`, item.textAnswer);
      count++;
    }
  }
  if (count === 0) {
    throw new Error('Belum ada berkas atau jawaban teks yang dapat dikemas ke ZIP.');
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, zipFilename.endsWith('.zip') ? zipFilename : `${zipFilename}.zip`);
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
