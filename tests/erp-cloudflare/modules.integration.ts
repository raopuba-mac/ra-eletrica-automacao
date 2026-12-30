// Integration test. The workflow first installs the loopback-only SDK module.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, query, where, getDocs, getDoc, setDoc, addDoc, deleteDoc, updateDoc, doc, getFirestore, connectFirestoreEmulator, terminate } from 'firebase/firestore';
import { initializeApp as initAdmin, deleteApp as deleteAdmin } from 'firebase-admin/app';
import { getAuth as adminAuth } from 'firebase-admin/auth';
import { getFirestore as adminDb } from 'firebase-admin/firestore';
import { auth, db } from '../../src/lib/firebase';
import { getStorage, connectStorageEmulator, ref, uploadBytes, getMetadata } from 'firebase/storage';
import { clientService } from '../../src/pages/app/Clients/services/clientService';
import { agendaService } from '../../src/pages/app/Agenda/services/agendaService';
import { financialService } from '../../src/pages/app/Financial/services/financialService';
import { leadService } from '../../src/pages/app/Leads/services/leadService';
import { serviceService } from '../../src/pages/app/Services/services/serviceService';
import { settingsService } from '../../src/pages/app/Settings/services/settingsService';
import { financialDayMs, todayFinancialIso } from '../../src/lib/financialIntegrity';

const projectId = 'demo-ra-erp-cloudflare';
assert.equal(auth.app.options.projectId, projectId);
assert.equal(db.app.options.projectId, projectId);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');
assert.equal(process.env.FIREBASE_STORAGE_EMULATOR_HOST, '127.0.0.1:9199');
const admin = initAdmin({ projectId }, 'test-only-seeder');
const otherApp = initializeApp({ projectId, apiKey: 'demo-key' }, 'test-other');
const otherAuth = getAuth(otherApp);
connectAuthEmulator(otherAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
const otherDb = getFirestore(otherApp);
connectFirestoreEmulator(otherDb, '127.0.0.1', 8080);
const guestApp = initializeApp({ projectId, apiKey: 'demo-key' }, 'test-guest');
const guestDb = getFirestore(guestApp);
connectFirestoreEmulator(guestDb, '127.0.0.1', 8080);
const denied = (error: any) => error?.code === 'permission-denied';
const fakePassword = 'test-only-fake-password-2026';
const email = 'ra-demo-owner@example.invalid';
const otherEmail = 'ra-demo-other@example.invalid';
const now = Date.now();
const failures: string[] = [];
async function check(label: string, fn: () => Promise<void>) {
  try { await fn(); }
  catch (e: any) {
    failures.push(label);
    console.error('FAIL ' + label + ': ' + (e?.code || e?.name || 'unknown') + ' ' + String(e?.message || '').slice(0, 800));
  }
}
try {
  // Only the local emulator is seeded using its in-process Admin SDK.
  const owner = await adminAuth(admin).createUser({ email, password: fakePassword, emailVerified: true });
  await adminAuth(admin).createUser({ email: otherEmail, password: fakePassword, emailVerified: true });
  const uid = (await signInWithEmailAndPassword(auth, email, fakePassword)).user.uid;
  assert.equal(uid, owner.uid);
  const otherUid = (await signInWithEmailAndPassword(otherAuth, otherEmail, fakePassword)).user.uid;
  await setDoc(doc(db, 'users', uid), { email, createdAt: now, updatedAt: now });
  await setDoc(doc(otherDb, 'users', otherUid), { email: otherEmail, createdAt: now, updatedAt: now });
  await adminDb(admin).doc('site_settings/public_config').set({ userId: uid, ownerId: uid });
  console.log('PASS auth emulada, perfis ficticios');
  const clientId = await clientService.addClient(uid, { name: 'Cliente ficticio CI', phone: '', email: '', address: '' });
  await clientService.updateClient(clientId, { name: 'Cliente ficticio atualizado', phone: '', email: '', address: '' });
  const clientRef = doc(db, 'clients', clientId);
  assert.equal((await getDoc(clientRef)).data()?.name, 'Cliente ficticio atualizado');
  await assert.rejects(deleteDoc(clientRef), denied);
  await assert.rejects(getDoc(doc(otherDb, 'clients', clientId)), denied);
  await assert.rejects(getDoc(doc(guestDb, 'clients', clientId)), denied);
  assert.equal((await getDocs(query(collection(otherDb,'clients'),where('userId','==',otherUid)))).size, 0);
  console.log('PASS clientes criar/editar, exclusao e acessos indevidos bloqueados');

  await check('orcamentos', async () => {
  // Payloads used by the original quote/order React hooks; this verifies the
  // actual Firestore rules and data contract, not the browser form itself.
  const quote = await addDoc(collection(db, 'quotes'), { userId: uid, clientId, clientName: 'Cliente ficticio atualizado', description: JSON.stringify({items:[{name:'Servico ficticio',price:100,quantity:1}],remarks:'',photos:[],discount:0}), totalAmount:100, status:'pending',createdAt:now,updatedAt:now });
  await updateDoc(quote, {status:'approved',updatedAt:Date.now()});
  assert.equal((await getDoc(quote)).data()?.status,'approved');
  await assert.rejects(getDoc(doc(otherDb,'quotes',quote.id)),denied);
  console.log('PASS orcamentos contrato de dados e regras');
  });

  await check('OS', async () => {
    const base = {userId:uid,clientId,description:'OS ficticia',status:'scheduled',scheduledDate:'2027-01-15',scheduledTime:'10:00',finalPrice:'100',photos:[],photosAfter:[],shareToken:'synthetic-test-token',createdAt:now,updatedAt:now};
    const os = await addDoc(collection(db,'serviceOrders'),base);
    await updateDoc(os,{status:'completed',updatedAt:Date.now()});
    assert.equal((await getDoc(os)).data()?.status,'completed');
    console.log('PASS OS vazia criar/concluir');
    const media = (n: number) => Array.from({length:n},(_,i) => 'https://example.invalid/fotos/teste-' + i + '.png');
    await updateDoc(os,{photos:media(12),photosAfter:media(12),updatedAt:Date.now()});
    const boundary = 'https://example.invalid/' + 'x'.repeat(2048-'https://example.invalid/'.length);
    const full = {...base,photos:Array(50).fill(boundary),photosAfter:Array(50).fill(boundary)};
    const fullRef = await addDoc(collection(db,'serviceOrders'),full);
    assert.equal((await getDoc(fullRef)).data()?.photos.length,50);
    assert.equal((await getDoc(fullRef)).data()?.photosAfter.length,50);
    await updateDoc(fullRef,{status:'completed',updatedAt:Date.now()});
    console.log('PASS OS 12+12 e limite 50+50, criar/editar');
    await updateDoc(os,{photos:['', 'https://example.invalid/actual.png', ''],photosAfter:[''],updatedAt:Date.now()});
    await updateDoc(os,{photos:[boundary],photosAfter:[boundary],updatedAt:Date.now()});
    for (const field of ['photos','photosAfter'] as const) {
      // The SDK refuses nested arrays before sending any request to Firestore.
      // Assert that specific client-side rejection separately from rules denials.
      const nested = [['https://example.invalid/test']];
      const nestedRejected = (e: any) => e?.code === 'invalid-argument' && String(e?.message).includes('Nested arrays');
      await assert.rejects(async () => updateDoc(os,{[field]:nested,updatedAt:Date.now()}),nestedRejected);
      await assert.rejects(async () => addDoc(collection(db,'serviceOrders'),{...base,[field]:nested}),nestedRejected);
      for (const value of [
        media(51), 'https://example.invalid/not-a-list', [123], [null], [{}],
        ['data:image/png;base64,AAAA'], ['DaTa:image/png;base64,AAAA\n'], [boundary+'x'], ['https://example.invalid/a\nhttps://example.invalid/b'], ['https://example.invalid/a\ndata:image/png;base64,AAAA'],
        [...media(49),'data:image/png;base64,AAAA'], [...media(49),null], [...media(49),boundary+'x'],
        [...media(25),'DATA:image/png;base64,AAAA',...media(24)]
      ]) {
        await assert.rejects(updateDoc(os,{[field]:value,updatedAt:Date.now()}),denied);
        await assert.rejects(addDoc(collection(db,'serviceOrders'),{...base,[field]:value}),denied);
      }
    }
    assert.equal((await getDoc(os)).data()?.photos[0],boundary);
    await assert.rejects(getDoc(doc(otherDb,'serviceOrders',os.id)),denied);
    await assert.rejects(updateDoc(doc(otherDb,'serviceOrders',os.id),{description:'invasao',updatedAt:Date.now()}),denied);
    await assert.rejects(addDoc(collection(otherDb,'serviceOrders'),base),denied);
    await assert.rejects(addDoc(collection(guestDb,'serviceOrders'),base),denied);
    await assert.rejects(updateDoc(os,{userId:otherUid,updatedAt:Date.now()}),denied);
    await assert.rejects(updateDoc(os,{createdAt:now+1,updatedAt:Date.now()}),denied);
    await assert.rejects(deleteDoc(doc(otherDb,'serviceOrders',os.id)),denied);
    await deleteDoc(fullRef);
    assert.equal((await adminDb(admin).doc('serviceOrders/'+fullRef.id).get()).exists,false);
    console.log('PASS OS limites 50/2048, Base64 e tipos invalidos bloqueados, isolamento e campos imutaveis');
  });

  await check('agenda', async () => {
  const agenda = {title:'Visita ficticia',description:'Nada externo',date:'2027-01-15T10:00',type:'visit',recurrence:'none',notifyTime:'none'};
  const eventId = await agendaService.addEvent(uid,agenda);
  await agendaService.updateEvent(eventId,{...agenda,title:'Visita ficticia alterada'});
  assert.equal((await getDoc(doc(db,'agenda',eventId))).data()?.title,'Visita ficticia alterada');
  console.log('PASS agenda criar/editar sem notificacoes');
  });

  await check('financeiro', async () => {
  const due = financialDayMs(todayFinancialIso());
  const finId = await financialService.createTransaction(uid,{type:'income',origin:'manual',description:'Receita ficticia',category:'Outros Serviços',amount:100,dueDate:due,status:'pending'});
  await financialService.updateTransaction(finId,{amount:120});
  await financialService.markAsPaid(finId,due,'pix');
  const fin = (await getDoc(doc(db,'financial_transactions',finId))).data();
  assert.equal(fin?.amount,120);
  assert.equal(fin?.status,'paid');
  assert.equal(fin?.paymentMethod,'pix');
  await assert.rejects(financialService.updateTransaction(finId,{amount:130}));
  console.log('PASS financeiro criar/editar/quitar e bloqueio de alteracao pelo servico');
  });

  await check('servicos', async () => {
  await serviceService.createService(uid,{name:'Servico ficticio',description:'Teste',price:'50'});
  let catalog = await getDocs(query(collection(db,'services'),where('userId','==',uid)));
  assert.equal(catalog.size,1);
  await serviceService.updateService(catalog.docs[0].id,{name:'Servico ficticio editado',description:'Teste',price:'60'});
  assert.equal((await getDoc(catalog.docs[0].ref)).data()?.price,60);
  console.log('PASS catalogo de servicos');
  });

  await check('leads', async () => {
  const lead = {userId:uid,name:'Lead ficticio',phone:'',email:'',address:'',serviceType:'Teste',status:'new',createdAt:now,updatedAt:now};
  const leadRef = await addDoc(collection(db,'leads'),lead);
  await leadService.updateLeadStatus(leadRef.id,'contacted');
  await leadService.convertLeadToClient(uid,{...lead,id:leadRef.id,status:'contacted'});
  assert.equal((await getDoc(leadRef)).data()?.status,'converted');
  assert.equal((await getDocs(query(collection(db,'clients'),where('userId','==',uid)))).size,2);
  console.log('PASS leads converter em cliente ficticio');
  });

  await check('portfolio', async () => {
  const portfolio = await addDoc(collection(db,'portfolio'),{userId:uid,title:'Projeto ficticio',description:'Teste',category:'Iluminação',photoUrl:'',mediaUrls:[],isPublic:false,createdAt:now,updatedAt:now});
  await assert.rejects(getDoc(doc(guestDb,'portfolio',portfolio.id)),denied);
  await updateDoc(portfolio,{title:'Projeto ficticio editado',updatedAt:Date.now()});
  assert.equal((await getDoc(portfolio)).data()?.title,'Projeto ficticio editado');
  console.log('PASS portfolio privado contrato e regras');
  });

  await check('configuracoes', async () => {
  const form = {name:'Administrador ficticio',companyName:'Empresa ficticia',phone:'',whatsappInfo:'',websiteSlug:'',bio:''};
  await settingsService.saveUserProfile(uid,form);
  assert.equal((await settingsService.getUserProfile(uid))?.name,form.name);
  console.log('PASS configuracoes ficticias');
  });

  await check('Storage (emulador Firebase)', async () => {
    const ownerStore = getStorage(auth.app);
    const otherStore = getStorage(otherApp, 'gs://' + projectId + '.appspot.com');
    connectStorageEmulator(otherStore, '127.0.0.1', 9199);
    const mediaPath = 'users/' + uid + '/service-orders/synthetic/before/photo.png';
    // Bytes fictícios: não é uma imagem de cliente.
    await uploadBytes(ref(ownerStore, mediaPath), new Uint8Array([1,2,3,4]), {contentType:'image/png'});
    assert.equal((await getMetadata(ref(ownerStore, mediaPath))).size, 4);
    await assert.rejects(getMetadata(ref(otherStore, mediaPath)), (e: any) => e?.code === 'storage/unauthorized');
    console.log('PASS armazenamento Firebase emulado: upload e isolamento de foto ficticia');
  });
  await signOut(auth);
  await assert.rejects(getDoc(clientRef),denied);
  console.log('PASS logout e acesso sem sessao bloqueado');
  if (failures.length) throw new Error('RESULTADO: falhas em ' + failures.join(', ') + '; demais testes executados; nenhum dado real.');
  console.log('RESULTADO: teste de modulos no emulador concluido; nenhum dado real.');
} finally {
  await Promise.allSettled([terminate(db),terminate(otherDb),terminate(guestDb)]);
  await Promise.allSettled([deleteApp(auth.app),deleteApp(otherApp),deleteApp(guestApp),deleteAdmin(admin)]);
}
