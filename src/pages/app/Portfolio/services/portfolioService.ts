import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  deleteDoc,
  deleteField,
  doc,
  updateDoc,
  setDoc,
  getDocFromServer,
  runTransaction,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../../../../lib/firebase';
import { OperationType, handleFirestoreError } from '../../../../lib/error';
import { storageService } from '../../../../services/storage/storageService';
import { PortfolioItem } from '../types/portfolio.types';
import { prepareImageForUpload } from '../../../../lib/imageHandler';
import { supabasePrivateStorage } from '../../../../services/storage/supabasePrivateStorage';

export const portfolioUploadsEnabled = import.meta.env.VITE_SUPABASE_PORTFOLIO_UPLOADS === 'true';

export const portfolioService = {
  subscribeToPortfolio(
    userId: string,
    onSuccess: (items: PortfolioItem[]) => void,
    onError?: (err: any) => void
  ): Unsubscribe {
    return onSnapshot(
      query(collection(db, 'portfolio'), where('userId', '==', userId)),
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as PortfolioItem[];
        onSuccess(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'portfolio');
        if (onError) onError(err);
      }
    );
  },

  subscribeToCategoryImages(
    onSuccess: (images: Record<string, string>, previewIds: string[]) => void
  ): Unsubscribe {
    return onSnapshot(
      doc(db, 'site_settings', 'categories'),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const previews = portfolioUploadsEnabled ? data.previewImages || {} : {};
          const previewIds = Object.keys(previews).filter(id => /^[1-8]$/.test(id) && typeof previews[id] === 'string' && previews[id].length > 0);
          onSuccess({ ...(data.images || {}), ...previews }, previewIds);
        } else {
          onSuccess({}, []);
        }
      },
      (err) => {
        console.error('Error loading category images:', err);
      }
    );
  },

  async updateCategoryPhoto(
    userId: string,
    categoryId: string,
    file: File
  ): Promise<string> {
    if (!/^[1-8]$/.test(categoryId) || !file.type.startsWith('image/')) {
      throw new Error('Selecione uma imagem para uma categoria válida.');
    }
    if (portfolioUploadsEnabled) {
      const configRef = doc(db, 'site_settings', 'public_config');
      const categoryRef = doc(db, 'site_settings', 'categories');
      const config = await getDocFromServer(configRef);
      if (config.data()?.ownerId !== userId) throw new Error('Somente o proprietário do site pode alterar as capas.');
      const previous = await getDocFromServer(categoryRef);
      if (previous.exists() && previous.data().userId !== userId) {
        throw new Error('As capas atuais não estão vinculadas ao proprietário do site. Nenhuma imagem foi alterada.');
      }
      const blob = await prepareImageForUpload(file, 800, 600, 0.8);
      const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
      const downloadUrl = await supabasePrivateStorage.upload(blob, {
        bucket: 'portfolio',
        path: [userId, 'categories', categoryId, crypto.randomUUID() + '.' + extension].join('/'),
      });
      // Preserve live images and all other category entries. The preview map
      // is intentionally promoted only during a later, controlled release.
      await runTransaction(db, async tx => {
        const owner = await tx.get(configRef);
        const current = await tx.get(categoryRef);
        if (owner.data()?.ownerId !== userId || (current.exists() && current.data().userId !== userId)) {
          throw new Error('A propriedade do site mudou. Nenhuma capa foi substituída.');
        }
        tx.set(categoryRef, { userId, previewImages: { [categoryId]: downloadUrl } }, { merge: true });
      });
      return downloadUrl;
    }
    const folderPath = storageService.getCategoryCoverPath(userId, categoryId);
    const downloadUrl = await storageService.prepareAndUploadImage(
      file,
      folderPath,
      800,
      600
    );

    const docRef = doc(db, 'site_settings', 'categories');
    try {
      await updateDoc(docRef, {
        [`images.${categoryId}`]: downloadUrl,
      });
    } catch (e: any) {
      if (
        e.code === 'not-found' ||
        e.message?.includes('No document to update')
      ) {
        await setDoc(docRef, { userId, images: { [categoryId]: downloadUrl } }, { merge: true });
      } else {
        throw e;
      }
    }

    return downloadUrl;
  },

  // Restore only the selected preview override. Do not touch images,
  // delete any storage object, or modify another category.
  async restoreCategoryPhoto(userId: string, categoryId: string): Promise<void> {
    if (!portfolioUploadsEnabled || !/^[1-8]$/.test(categoryId)) {
      throw new Error('Restauração indisponível neste ambiente.');
    }
    const configRef = doc(db, 'site_settings', 'public_config');
    const categoryRef = doc(db, 'site_settings', 'categories');
    await runTransaction(db, async tx => {
      const owner = await tx.get(configRef);
      const current = await tx.get(categoryRef);
      if (!userId || owner.data()?.ownerId !== userId || (current.exists() && current.data().userId !== userId)) {
        throw new Error('Somente o proprietário do site pode restaurar as capas.');
      }
      if (!current.exists() || !current.data().previewImages?.[categoryId]) return;
      tx.update(categoryRef, { [`previewImages.${categoryId}`]: deleteField() });
    });
  },

  async uploadProjectImage(
    userId: string,
    editingId: string | null,
    file: File
  ): Promise<string> {
    const folderPath = storageService.getPortfolioPath(
      userId,
      editingId || 'draft'
    );
    return await storageService.prepareAndUploadImage(
      file,
      folderPath,
      1200,
      1200
    );
  },

  async uploadProjectMedia(userId: string, editingId: string | null, file: File): Promise<string> {
    if (!portfolioUploadsEnabled) {
      if (!file.type.startsWith('image/')) throw new Error('Envio de vídeos ainda não habilitado neste ambiente.');
      return this.uploadProjectImage(userId, editingId, file);
    }
    if (!userId || !/^[A-Za-z0-9_-]+$/.test(userId) || (editingId && !/^[A-Za-z0-9_-]+$/.test(editingId))) {
      throw new Error('Sessão ou projeto inválido.');
    }
    const isImage = file.type.startsWith('image/');
    const videoExtensions: Record<string, string> = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
    if (!isImage && !videoExtensions[file.type]) throw new Error('Use imagens ou vídeos MP4, MOV ou WEBM.');
    if (!isImage && file.size > 50 * 1024 * 1024) throw new Error('O vídeo ultrapassa 50 MB.');
    const blob = isImage ? await prepareImageForUpload(file, 1200, 1200, 0.8) : file;
    const ext = isImage
      ? (blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg')
      : videoExtensions[file.type];
    const projectPath = editingId || 'draft-' + crypto.randomUUID();
    const path = [userId, 'portfolio', projectPath, crypto.randomUUID() + '.' + ext].join('/');
    return supabasePrivateStorage.upload(blob, { bucket: 'portfolio', path });
  },

  async savePortfolioItem(
    editingId: string | null,
    userId: string,
    docData: any
  ): Promise<void> {
    try {
      if (editingId) {
        await updateDoc(doc(db, 'portfolio', editingId), docData);
      } else {
        await addDoc(collection(db, 'portfolio'), {
          ...docData,
          userId,
          createdAt: Date.now(),
        });
      }
    } catch (err: any) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        'portfolio'
      );
      throw err;
    }
  },

  async toggleVisibility(id: string, currentIsPublic: boolean): Promise<void> {
    try {
      await updateDoc(doc(db, 'portfolio', id), {
        isPublic: !currentIsPublic,
        updatedAt: Date.now(),
      });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.UPDATE, 'portfolio');
      throw err;
    }
  },

  async deletePortfolioItem(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'portfolio', id));
    } catch (err: any) {
      handleFirestoreError(err, OperationType.DELETE, 'portfolio');
      throw err;
    }
  },
};
