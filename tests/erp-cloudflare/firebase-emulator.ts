// COPIED TO src/lib/firebase.ts ONLY INSIDE THE EPHEMERAL CI WORKSPACE.
// No production configuration is imported.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';

export const TEST_PROJECT = 'demo-ra-erp-cloudflare';
const inBrowser = typeof window !== 'undefined';
if (inBrowser) {
  if (!['localhost','127.0.0.1'].includes(window.location.hostname)) throw new Error('ERP_TEST_ONLY_LOOPBACK');
} else {
  if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' ||
      process.env.FIREBASE_STORAGE_EMULATOR_HOST !== '127.0.0.1:9199') throw new Error('ERP_TEST_EMULATORS_REQUIRED');
}
export const app = initializeApp({
  projectId: TEST_PROJECT, apiKey: 'demo-key', authDomain: TEST_PROJECT + '.firebaseapp.com',
  storageBucket: TEST_PROJECT + '.appspot.com',
});
export const auth = getAuth(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
export const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080);
export const storage = getStorage(app);
connectStorageEmulator(storage, '127.0.0.1', 9199);
