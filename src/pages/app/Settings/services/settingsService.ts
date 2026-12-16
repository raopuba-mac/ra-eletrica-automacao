import {
  doc,
  getDoc,
  updateDoc,
  setDoc,
  disableNetwork,
  enableNetwork,
  collection,
  getDocs,
  getDocsFromServer,
  query,
  where,
} from 'firebase/firestore';
import { auth, db } from '../../../../lib/firebase';
import { OperationType, handleFirestoreError } from '../../../../lib/error';
import {
  SettingsFormData,
  BackupData,
  BackupPreviewSummary,
  RestorationResult,
} from '../types/settings.types';
import { formatBackupFileName, LOGO_IMG_PATH } from '../utils/settingsUtils';
import { validateBackupV2, compareBackupIds } from '../utils/backupValidation';

function sanitizeFirestoreData(data: any): any {
  if (data === null || data === undefined) return data;
  if (typeof data === 'object') {
    if (typeof data.toDate === 'function') {
      return data.toDate().getTime();
    }
    if (
      typeof data.seconds === 'number' &&
      typeof data.nanoseconds === 'number'
    ) {
      return data.seconds * 1000 + Math.floor(data.nanoseconds / 1000000);
    }
    if (Array.isArray(data)) {
      return data.map(sanitizeFirestoreData);
    }
    const result: Record<string, any> = {};
    for (const key of Object.keys(data)) {
      result[key] = sanitizeFirestoreData(data[key]);
    }
    return result;
  }
  return data;
}

export const settingsService = {
  async getUserProfile(userId: string, authUser?: { displayName?: string | null; email?: string | null }): Promise<SettingsFormData | null> {
    try {
      let profile: SettingsFormData = {
        name: '',
        companyName: '',
        phone: '',
        whatsappInfo: '',
        websiteSlug: '',
        bio: '',
      };

      // 1. Prioritize reading existing data from users/{userId}
      const docRef = doc(db, 'users', userId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        profile = {
          name: data.name || '',
          companyName: data.companyName || '',
          phone: data.phone || '',
          whatsappInfo: data.whatsappInfo || '',
          websiteSlug: data.websiteSlug || '',
          bio: data.bio || '',
        };
      }

      // 2. Fallback to site_settings/public_config for empty fields ONLY if it belongs to the authenticated user
      if (!profile.companyName || !profile.whatsappInfo || !profile.phone || !profile.name) {
        try {
          const configRef = doc(db, 'site_settings', 'public_config');
          const configSnap = await getDoc(configRef);
          if (configSnap.exists()) {
            const cfg = configSnap.data();
            const isOwner = cfg.userId === userId || cfg.ownerId === userId;
            if (isOwner) {
              if (!profile.companyName && cfg.companyName) profile.companyName = cfg.companyName;
              if (!profile.whatsappInfo && cfg.whatsappInfo) profile.whatsappInfo = cfg.whatsappInfo;
              if (!profile.phone && (cfg.phone || cfg.whatsappInfo)) profile.phone = cfg.phone || cfg.whatsappInfo;
              if (!profile.name && cfg.name) profile.name = cfg.name;
            }
          }
        } catch (_) {
          // Fallback reading silent catch
        }
      }

      // 3. Fallback to safe Auth info for name if still empty
      if (!profile.name && authUser?.displayName) {
        profile.name = authUser.displayName;
      }

      // 4. Remaining empty fields stay empty ("")

      return profile;
    } catch (e) {
      handleFirestoreError(e, OperationType.GET, `users/${userId}`);
      throw e;
    }
  },

  async saveUserProfile(userId: string, form: SettingsFormData): Promise<void> {
    try {
      const docRef = doc(db, 'users', userId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        await updateDoc(docRef, { ...form, updatedAt: Date.now() });
      } else {
        await setDoc(docRef, {
          ...form,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      throw err;
    }
  },

  async exportBackup(userId: string): Promise<File> {
    if (auth.currentUser?.uid !== userId) throw new Error('Sessão inválida.');
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);
    const profile = userSnap.exists() ? userSnap.data() : null;

    const fetchCollection = async (colName: string) => {
      const snap = await getDocs(
        query(collection(db, colName), where('userId', '==', userId))
      );
      return snap.docs.map((d) => ({
        ...d.data(),
        _id: d.id,
      }));
    };

    const clients = await fetchCollection('clients');
    const leads = await fetchCollection('leads');
    const quotes = await fetchCollection('quotes');
    const serviceOrders = await fetchCollection('serviceOrders');
    const agenda = await fetchCollection('agenda');
    const services = await fetchCollection('services');
    const portfolio = await fetchCollection('portfolio');
    const financial_transactions = await fetchCollection('financial_transactions');

    const siteSettingsSnap = await getDocs(collection(db, 'site_settings'));
    const site_settings = siteSettingsSnap.docs.map((d) => ({
      ...d.data(),
      _id: d.id,
    }));

    const backupObj = {
      version: 2,
      app: 'RA ERP',
      exportedAt: new Date().toISOString(),
      userId,
      collections: [
        'clients',
        'leads',
        'quotes',
        'serviceOrders',
        'agenda',
        'services',
        'portfolio',
        'site_settings',
        'financial_transactions',
      ],
      profile: sanitizeFirestoreData(profile),
      data: {
        clients: sanitizeFirestoreData(clients),
        leads: sanitizeFirestoreData(leads),
        quotes: sanitizeFirestoreData(quotes),
        serviceOrders: sanitizeFirestoreData(serviceOrders),
        agenda: sanitizeFirestoreData(agenda),
        services: sanitizeFirestoreData(services),
        portfolio: sanitizeFirestoreData(portfolio),
        site_settings: sanitizeFirestoreData(site_settings),
        financial_transactions: sanitizeFirestoreData(financial_transactions),
      },
    };

    if (auth.currentUser?.uid !== userId) throw new Error('Sessão alterada. Gere o backup novamente.');
    return new File([JSON.stringify(backupObj, null, 2)], formatBackupFileName(), {
      type: 'application/json',
      lastModified: Date.now(),
    });
  },

  parseAndValidateBackup(fileContent: string, userId: string): BackupPreviewSummary {
    if (auth.currentUser?.uid !== userId) throw new Error('Sessão inválida.');
    return validateBackupV2(fileContent, userId);
  },

  // Read-only comparison: no database writes, no profile changes, no data migration.
  async importBackup(userId: string, previewSummary: BackupPreviewSummary): Promise<RestorationResult> {
    if (auth.currentUser?.uid !== userId || previewSummary.userId !== userId) throw new Error('Backup incompatível com a conta conectada.');
    const breakdown: RestorationResult['breakdown'] = {};
    let existingCount = 0;
    let missingCount = 0;
    let unknownCount = 0;
    for (const [colName, items] of Object.entries(previewSummary.normalizedData)) {
      if (auth.currentUser?.uid !== userId) throw new Error('Sessão alterada. Verificação interrompida.');
      if (!items.length) {
        breakdown[colName] = { existing: 0, missing: 0, unknown: 0 };
        continue;
      }
      try {
        const source = colName === 'site_settings' ? collection(db, colName) : query(collection(db, colName), where('userId', '==', userId));
        const snapshot = await getDocsFromServer(source);
        const ids = new Set(snapshot.docs.filter(d => d.data().userId === userId).map(d => d.id));
        const { existing, missing, unknown } = compareBackupIds(items, ids);
        breakdown[colName] = { existing, missing, unknown };
        existingCount += existing;
        missingCount += missing;
      } catch {
        breakdown[colName] = { existing: 0, missing: 0, unknown: items.length };
        unknownCount += items.length;
      }
    }
    if (auth.currentUser?.uid !== userId) throw new Error('Sessão alterada. Verificação interrompida.');
    return { existingCount, missingCount, unknownCount, breakdown };
  },

  async forceSyncData(): Promise<void> {
    await disableNetwork(db);
    await enableNetwork(db);
  },

  async downloadLogo(): Promise<void> {
    try {
      const response = await fetch(LOGO_IMG_PATH);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'RA_Logo_Clean_Professional.jpg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading logo image:', err);
      window.open(LOGO_IMG_PATH, '_blank');
    }
  },
};
