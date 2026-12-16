import type jsPDF from 'jspdf';

// Embed the approved institutional RA logo used by the document generators.
// Vite inlines the asset in a lazy-loaded module, bypassing SPA rewrites and image fetches.
async function getOfficialLogo(): Promise<string> {
  const { default: data } = await import('../assets/images/ra-official-logo.jpg?inline');
  if (!data.startsWith('data:image/jpeg;base64,')) throw new Error('Invalid official RA logo asset');
  return data;
}

function drawLogo(pdf: jsPDF, data: string): void {
  const { width, height } = pdf.getImageProperties(data);
  if (!(width > 0 && height > 0)) throw new Error('Invalid RA logo dimensions');
  const scale = Math.min(45 / width, 30 / height);
  const w = width * scale;
  const h = height * scale;
  pdf.addImage(data, 'JPEG', 196 - w, 10 + (30 - h) / 2, w, h);
}

export async function addOfficialPdfLogo(pdf: jsPDF): Promise<void> {
  const data = await getOfficialLogo();
  try {
    drawLogo(pdf, data);
  } catch {
    // Normalize JPEG encoding in the browser if jsPDF cannot read the original.
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Unable to decode official RA logo'));
      image.src = data;
    });
    const scale = Math.min(1, 800 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to normalize official RA logo');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    drawLogo(pdf, canvas.toDataURL('image/jpeg', 0.95));
  }
}

export const RA_WEBSITE = 'www.ra-eletrica.com.br';

export function formatPdfPhone(value: string): string {
  const input = String(value || '').trim();
  let digits = input.replace(/\D/g, '');
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) digits = digits.slice(2);
  if (digits.length === 11) return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 7) + '-' + digits.slice(7);
  if (digits.length === 10) return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 6) + '-' + digits.slice(6);
  return input;
}

export function drawOfficialPdfHeaderLine(pdf: jsPDF): void {
  pdf.setDrawColor(37, 99, 235);
  pdf.setLineWidth(0.6);
  pdf.line(14, 43, 196, 43);
}

// Keep footer within the existing reserved A4 area; no change to document data.
export function drawOfficialPdfFooter(pdf: jsPDF, company: string, phone: string, email: string, note: string): void {
  const clean = (s: string) => String(s || '').replace(/\s+/g, ' ').trim();
  const centered = (value: string, y: number, size: number) => {
    const text = clean(value);
    pdf.setFontSize(size);
    const width = pdf.getTextWidth(text);
    if (width > 182) pdf.setFontSize(size * 182 / width);
    pdf.text(text, 105, y, { align: 'center' });
  };
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.4);
  pdf.line(14, 275, 196, 275);
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(15, 23, 42);
  centered(company, 280, 9);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(71, 85, 105);
  const formatted = formatPdfPhone(phone.replace(/^WhatsApp:\s*/i, ''));
  const contacts = [formatted ? 'WhatsApp: ' + formatted : '', clean(email).replace(/^E-mail:\s*/i, '')].filter(Boolean).join('  |  ');
  if (contacts) centered(contacts, 284.5, 8);
  pdf.setTextColor(37, 99, 235);
  centered(RA_WEBSITE, 289, 8);
  pdf.setTextColor(100, 116, 139);
  centered(note, 293, 7);
}
