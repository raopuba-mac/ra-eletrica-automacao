import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../../lib/firebase';
import { prepareImageForUpload } from '../../lib/imageHandler';
import { supabasePrivateStorage } from './supabasePrivateStorage';
import { isPrivateMedia } from './mediaAccess';

const osSupabaseEnabled = import.meta.env.VITE_SUPABASE_OS_UPLOADS === 'true';

function privateOrderPath(path: string): string | null {
  const match = /^users\/([A-Za-z0-9_-]+)\/service-orders\/([A-Za-z0-9_-]+)\/(before|after)\/([A-Za-z0-9_.-]+)$/.exec(path);
  if (!match) return null;
  const [, uid, order, section, filename] = match;
  return [uid, 'service-orders', order === 'draft' ? 'draft-' + crypto.randomUUID() : order, section, filename].join('/');
}


/**
 * Generates a unique filename preserving extension or defaulting to .jpg
 */
function generateUniqueFileName(file?: File): string {
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 9);
  let ext = 'jpg';
  if (file && file.name) {
    const parts = file.name.split('.');
    if (parts.length > 1) {
      ext = parts.pop()?.toLowerCase() || 'jpg';
    }
  }
  return `${timestamp}_${randomStr}.${ext}`;
}

export const storageService = {
  /**
   * Uploads a File or Blob to Firebase Storage and returns its public download URL.
   */
  async uploadFile(blobOrFile: Blob | File, path: string): Promise<string> {
    try {
      const objectPath = osSupabaseEnabled ? privateOrderPath(path) : null;
      if (objectPath) {
        return await supabasePrivateStorage.upload(blobOrFile, { bucket: 'service-orders', path: objectPath });
      }
      if (osSupabaseEnabled && /^users\/[^/]+\/service-orders\//.test(path)) {
        throw new Error('Caminho da ordem de serviço inválido.');
      }
      const storageRef = ref(storage, path);
      const snapshot = await uploadBytes(storageRef, blobOrFile, {
        contentType: blobOrFile.type || 'application/octet-stream'
      });
      const downloadUrl = await getDownloadURL(snapshot.ref);
      return downloadUrl;
    } catch (error: any) {
      console.error(`[StorageService] Upload error at path "${path}":`, error);
      throw new Error(`Falha no upload da imagem: ${error.message || 'Erro desconhecido'}`);
    }
  },

  /**
   * Prepares (resizes/compresses) an image and uploads it to Firebase Storage.
   */
  async prepareAndUploadImage(
    file: File,
    storagePathFolder: string,
    maxWidth = 1200,
    maxHeight = 1200,
    quality = 0.8
  ): Promise<string> {
    const processedBlob = await prepareImageForUpload(file, maxWidth, maxHeight, quality);
    const fileName = generateUniqueFileName().replace(/\.jpg$/, processedBlob.type === 'image/png' ? '.png' : processedBlob.type === 'image/webp' ? '.webp' : '.jpg');
    const fullPath = `${storagePathFolder}/${fileName}`;
    return this.uploadFile(processedBlob, fullPath);
  },


  /**
   * Uploads an approved service-order video directly to Firebase Storage.
   */
  async uploadServiceOrderVideo(file: File, storagePathFolder: string): Promise<string> {
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/webm'];
    if (!allowedTypes.includes(file.type)) {
      throw new Error('Formato de vídeo não permitido. Use MP4, MOV ou WEBM.');
    }
    if (file.size > 50 * 1024 * 1024) {
      throw new Error('O vídeo ultrapassa o limite de 50 MB.');
    }
    const fullPath = `${storagePathFolder}/${generateUniqueFileName(file)}`;
    return this.uploadFile(file, fullPath);
  },

  /**
   * Helper path generator for Service Orders photos (Before/After)
   */
  getServiceOrderPath(userId: string, orderId: string, type: 'before' | 'after' | string = 'before'): string {
    return `users/${userId}/service-orders/${orderId}/${type}`;
  },

  /**
   * Helper path generator for Quotes photos
   */
  getQuotePath(userId: string, quoteId: string): string {
    return `users/${userId}/quotes/${quoteId}`;
  },

  /**
   * Helper path generator for Portfolio items
   */
  getPortfolioPath(userId: string, portfolioId: string): string {
    return `users/${userId}/portfolio/${portfolioId}`;
  },

  /**
   * Helper path generator for Category covers
   */
  getCategoryCoverPath(userId: string, categoryId: string): string {
    return `users/${userId}/categories/${categoryId}`;
  },

  /**
   * Attempts to delete a file from storage given its download URL or path.
   * Fails gracefully if file is not found or is a Base64 string.
   */
  async deleteFileByUrl(fileUrl: string): Promise<void> {
    if (isPrivateMedia(fileUrl || '')) {
      await supabasePrivateStorage.remove(fileUrl);
      return;
    }
    if (!fileUrl || !fileUrl.includes('firebasestorage.googleapis.com')) {
      return; // Not a Firebase Storage URL or already Base64
    }
    try {
      const fileRef = ref(storage, fileUrl);
      await deleteObject(fileRef);
    } catch (error) {
      console.warn('[StorageService] Error deleting file (ignored):', error);
    }
  }
};
