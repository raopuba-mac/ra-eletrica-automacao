import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp as initAdmin, deleteApp as deleteAdmin } from 'firebase-admin/app';
import { getFirestore as adminFirestore } from 'firebase-admin/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, getDocs, terminate } from 'firebase/firestore';

const projectId = 'demo-ra-rules';
if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8188' ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9198') {
  throw new Error('Both local emulators are required; no deployed project permitted.');
}
const admin = initAdmin({ projectId }, 'synthetic-admin');
const seed = adminFirestore(admin);
const apps = ['owner', 'other', 'anonymous'].map(name => {
  const app = initializeApp({ projectId, apiKey: 'demo-key', authDomain: 'demo-ra-rules.firebaseapp.com' }, name);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9198', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8188);
  return { app, auth, db };
});
const [owner, other, guest] = apps;
const denied = (p: Promise<unknown>) => assert.rejects(p, (e: any) => e?.code === 'permission-denied');
const stamp = 1767225600000;

test('Candidate security rules, synthetic authenticated and signed-out users', async t => {
  try {
    const uid = (await signInAnonymously(owner.auth)).user.uid;
    const otherUid = (await signInAnonymously(other.auth)).user.uid;
    const client = { userId: uid, name: 'Synthetic client', createdAt: stamp, updatedAt: stamp };
    await seed.collection('users').doc(uid).create({ email: 'synthetic@example.invalid', createdAt: stamp, updatedAt: stamp });
    await seed.collection('site_settings').doc('public_config').create({ userId: uid, ownerId: uid });
    const tx = { userId: uid, description: 'Synthetic', amount: 10, dueDate: stamp, type: 'income', status: 'pending', origin: 'manual', createdAt: stamp, updatedAt: stamp };
    await t.test('owner can create and read client, strangers cannot read or change', async () => {
      await setDoc(doc(owner.db, 'clients', 'c1'), client);
      assert.equal((await getDoc(doc(owner.db, 'clients', 'c1'))).data()?.name, client.name);
      await denied(getDoc(doc(other.db, 'clients', 'c1')));
      await denied(getDoc(doc(guest.db, 'clients', 'c1')));
      await denied(updateDoc(doc(other.db, 'clients', 'c1'), { name: 'Other' }));
      await denied(updateDoc(doc(owner.db, 'clients', 'c1'), { userId: otherUid }));
      await denied(deleteDoc(doc(owner.db, 'clients', 'c1')));
      await updateDoc(doc(owner.db, 'clients', 'c1'), { name: 'Updated', updatedAt: stamp + 1 });
      assert.equal((await getDocs(query(collection(owner.db, 'clients'), where('userId', '==', uid)))).size, 1);
      await denied(getDocs(collection(owner.db, 'clients')));
    });
    await t.test('public direct lead creation denied; owner dashboard creation allowed', async () => {
      const lead = { userId: uid, name: 'Synthetic', phone: '000', status: 'new', createdAt: stamp, updatedAt: stamp };
      await denied(setDoc(doc(guest.db, 'leads', 'guest'), lead));
      await denied(setDoc(doc(other.db, 'leads', 'other'), lead));
      await setDoc(doc(owner.db, 'leads', 'owner'), lead);
    });
    await t.test('direct Push access is denied even for owner', async () => {
      await seed.collection('push_subscriptions').doc('sub').create({ userId: uid });
      await denied(getDoc(doc(owner.db, 'push_subscriptions', 'sub')));
      await denied(setDoc(doc(owner.db, 'push_subscriptions', 'new'), { userId: uid }));
    });
    await t.test('manual pending income allowed; paid entries cannot be edited or deleted', async () => {
      await setDoc(doc(owner.db, 'financial_transactions', 'p1'), tx);
      await denied(setDoc(doc(owner.db, 'financial_transactions', 'linked'), { ...tx, origin: 'service_order', originId: 'os-1' }));
      await denied(setDoc(doc(owner.db, 'financial_transactions', 'paid-new'), { ...tx, status: 'paid' }));
      await denied(getDoc(doc(other.db, 'financial_transactions', 'p1')));
      await denied(updateDoc(doc(owner.db, 'financial_transactions', 'p1'), { status: 'paid', amount: 20, paymentDate: stamp, paymentMethod: 'pix', updatedAt: stamp + 1 }));
      await updateDoc(doc(owner.db, 'financial_transactions', 'p1'), { status: 'paid', paymentDate: stamp, paymentMethod: 'pix', updatedAt: stamp + 1 });
      await denied(updateDoc(doc(owner.db, 'financial_transactions', 'p1'), { amount: 30, updatedAt: stamp + 2 }));
      await denied(deleteDoc(doc(owner.db, 'financial_transactions', 'p1')));
    });
    await t.test('only canonical owner public portfolio is readable by guest', async () => {
      const item = { title: 'Synthetic', createdAt: stamp, updatedAt: stamp };
      await seed.collection('portfolio').doc('public').create({ ...item, userId: uid, isPublic: true });
      await seed.collection('portfolio').doc('private').create({ ...item, userId: uid, isPublic: false });
      await seed.collection('portfolio').doc('foreign').create({ ...item, userId: otherUid, isPublic: true });
      assert.equal((await getDoc(doc(guest.db, 'portfolio', 'public'))).exists(), true);
      await denied(getDoc(doc(guest.db, 'portfolio', 'private')));
      await denied(getDoc(doc(guest.db, 'portfolio', 'foreign')));
    });
  } finally {
    await Promise.all(apps.map(async x => { await terminate(x.db); await deleteApp(x.app); }));
    await seed.terminate();
    await deleteAdmin(admin);
  }
});
