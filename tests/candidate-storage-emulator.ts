import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getStorage, connectStorageEmulator, ref, uploadBytes, getMetadata, deleteObject } from 'firebase/storage';
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');
assert.equal(process.env.FIREBASE_STORAGE_EMULATOR_HOST, '127.0.0.1:9199');
const apps = ['owner','other','guest'].map(name => initializeApp({projectId:'demo-ra-policy',apiKey:'demo-key',storageBucket:'demo-ra-policy.appspot.com'},name));
const auths = apps.map(app => {const a=getAuth(app);connectAuthEmulator(a,'http://127.0.0.1:9099',{disableWarnings:true});return a;});
const stores = apps.map(app => {const s=getStorage(app);connectStorageEmulator(s,'127.0.0.1',9199);return s;});
const denied = (e:unknown) => (e as {code?:string}).code === 'storage/unauthorized';
try {
 const uid=(await signInAnonymously(auths[0])).user.uid;
 await signInAnonymously(auths[1]);
 const root='users/'+uid+'/';
 const put=(i:number,path:string,type='image/png',size=4)=>uploadBytes(ref(stores[i],root+path),new Uint8Array(size),{contentType:type});
 const read=(i:number,path:string)=>getMetadata(ref(stores[i],root+path));
 for(const path of ['service-orders/synthetic/before/photo.png','quotes/synthetic/photo.png']){
  await put(0,path);
  assert.equal((await read(0,path)).size,4);
  for(const i of [1,2]){
   await assert.rejects(read(i,path),denied);
   await assert.rejects(put(i,path),denied);
   await assert.rejects(deleteObject(ref(stores[i],root+path)),denied);
  }
 }
 for(const path of ['portfolio/synthetic/photo.png','categories/synthetic/photo.png']){
  await put(0,path);
  for(const i of [1,2]){
   assert.equal((await read(i,path)).size,4);
   await assert.rejects(put(i,path),denied);
  }
 }
 await put(0,'service-orders/synthetic/after/video.mp4','video/mp4');
 await assert.rejects(put(0,'service-orders/synthetic/invalid/photo.png'),denied);
 await assert.rejects(put(0,'service-orders/synthetic/before/file.txt','text/plain'),denied);
 await assert.rejects(put(0,'service-orders/synthetic/before/large.png','image/png',10*1024*1024+1),denied);
 await assert.rejects(put(0,'service-orders/synthetic/after/large.mp4','video/mp4',50*1024*1024+1),denied);
 await assert.rejects(put(0,'unknown/photo.png'),denied);
 await deleteObject(ref(stores[0],root+'service-orders/synthetic/before/photo.png'));
 console.log('Synthetic storage access and media limits passed');
} finally {await Promise.all(apps.map(app=>deleteApp(app)));}
