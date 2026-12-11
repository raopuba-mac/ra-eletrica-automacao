import { prepareImageForUpload } from '../../../../lib/imageHandler';
import { supabasePrivateStorage } from '../../../../services/storage/supabasePrivateStorage';

// Private commercial attachments share the existing private bucket,
// but use a distinct quotes namespace, never the public portfolio path.
export async function uploadQuotePhoto(userId: string, quoteId: string | undefined, file: File): Promise<string> {
  if (!/^[A-Za-z0-9_-]+$/.test(userId) || (quoteId && !/^[A-Za-z0-9_-]+$/.test(quoteId))) {
    throw new Error('Sessão ou orçamento inválido.');
  }
  if (!file.type.startsWith('image/')) throw new Error('Selecione uma imagem.');
  const blob = await prepareImageForUpload(file, 800, 800, 0.65);
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  return supabasePrivateStorage.upload(blob, {
    bucket: 'service-orders',
    path: [userId, 'quotes', quoteId || 'draft-' + crypto.randomUUID(), crypto.randomUUID() + '.' + ext].join('/'),
  });
}
