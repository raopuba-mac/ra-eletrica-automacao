import type jsPDF from 'jspdf';

// Embed the exact same JPEG used by the website and dashboard (public/logo.jpg).
// Vite inlines the asset in a lazy-loaded module, bypassing SPA rewrites and image fetches.
async function getOfficialLogo(): Promise<string> {
  const { default: data } = await import('../assets/images/ra-official-logo.jpg?inline');
  if (!data.startsWith('data:image/jpeg;base64,')) throw new Error('Invalid official RA logo asset');
  return data;
}

function drawLogo(pdf: jsPDF, data: string): void {
  const { width, height } = pdf.getImageProperties(data);
  if (!(width > 0 && height > 0)) throw new Error('Invalid RA logo dimensions');
  const scale = Math.min(30 / width, 30 / height);
  const w = width * scale;
  const h = height * scale;
  pdf.addImage(data, 'JPEG', 166 + (30 - w) / 2, 10 + (30 - h) / 2, w, h);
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
