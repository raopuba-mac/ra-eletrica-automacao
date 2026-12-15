import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, collection, query, where, deleteDoc, updateDoc } from 'firebase/firestore';
import { initializeApp as adminInit, deleteApp as adminDelete } from 'firebase-admin/app';
import { getFirestore as adminDb } from 'firebase-admin/firestore';
const projectId = 'demo-ra-policy';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');
const apps = ['owner','other','guest','scheduler'].map(name => initializeApp({projectId,apiKey:'demo-key'},name));
const auths = apps.map(app => { const auth=getAuth(app); connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true}); return auth; });
const dbs = apps.map(app => {const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8080);return db;});
const admin=adminInit({projectId},'seed');
try {
 const owner=(await signInAnonymously(auths[0])).user.uid;
 await signInAnonymously(auths[1]);
 const {createUserWithEmailAndPassword}=await import('firebase/auth');
 await createUserWithEmailAndPassword(auths[3],'scheduler@ra-eletrica.com','synthetic-password-123');
 await adminDb(admin).doc('services/synthetic').set({userId:owner,name:'Synthetic',createdAt:1,updatedAt:1});
 await adminDb(admin).doc('notification_events/synthetic').set({userId:owner,type:'test',originId:'test',status:'sent'});
 await adminDb(admin).doc('users/'+owner).set({email:'synthetic@example.invalid',createdAt:1,updatedAt:1});
 const denied=(e:unknown)=> (e as {code?:string}).code==='permission-denied';
 assert.equal((await getDoc(doc(dbs[0],'services/synthetic'))).exists(),true);
 assert.equal((await getDocs(query(collection(dbs[0],'services'),where('userId','==',owner)))).size,1);
 await assert.rejects(getDocs(collection(dbs[0],'services')),denied);
 for(const db of dbs.slice(1)) {
  await assert.rejects(getDoc(doc(db,'services/synthetic')),denied);
  await assert.rejects(getDocs(query(collection(db,'services'),where('userId','==',owner))),denied);
 }
 await assert.rejects(getDoc(doc(dbs[3],'users/'+owner)),denied);
 await assert.rejects(getDoc(doc(dbs[3],'notification_events/synthetic')),denied);
 await assert.rejects(setDoc(doc(dbs[3],'notification_events/new'),{userId:owner,type:'test',originId:'test',status:'sent'}),denied);
 const client = doc(dbs[0],'clients/synthetic');
 await setDoc(client,{userId:owner,name:'Synthetic client',createdAt:1,updatedAt:1});
 await updateDoc(client,{name:'Updated synthetic client',updatedAt:2});
 await assert.rejects(deleteDoc(client),denied);
 await assert.rejects(deleteDoc(doc(dbs[1],'clients/synthetic')),denied);
 await assert.rejects(deleteDoc(doc(dbs[2],'clients/synthetic')),denied);
 assert.equal((await getDoc(client)).data()?.name,'Updated synthetic client');
 console.log('Synthetic client create/update allowed; hard-delete denied; record preserved');
 console.log('Synthetic owner, other, guest and legacy scheduler policy checks passed');
} finally { await Promise.all(apps.map(app=>deleteApp(app))); await adminDelete(admin); }
