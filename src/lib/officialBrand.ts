import officialLogoUrl from '../assets/images/ra-official-logo.jpg';

// Same original Git asset as public/logo.jpg; bundled URL is versioned by Vite.
export { officialLogoUrl };

type PdfLogo = { data: string; width: number; height: number };

async function decodeLogo(url: string): Promise<PdfLogo> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Unable to load official RA logo'));
    img.src = url;
  });
  if (!img.naturalWidth || !img.naturalHeight) throw new Error('Invalid RA logo');
  const scale = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to prepare RA logo for PDF');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { data: canvas.toDataURL('image/jpeg', 0.95), width: canvas.width, height: canvas.height };
}

export async function loadOfficialPdfLogo(): Promise<PdfLogo> {
  try {
    return await decodeLogo(officialLogoUrl);
  } catch {
    return decodeLogo('/logo.jpg?v=6');
  }
}
