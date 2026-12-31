import * as sdk from 'firebase/firestore';
export * from 'firebase/firestore';
const blocked = () => Promise.reject(Object.assign(new Error('Prévia de validação: gravações estão bloqueadas.'), {code:'permission-denied'}));
export const addDoc = blocked as typeof sdk.addDoc;
export const setDoc = blocked as typeof sdk.setDoc;
export const updateDoc = blocked as typeof sdk.updateDoc;
export const deleteDoc = blocked as typeof sdk.deleteDoc;
export const runTransaction = blocked as typeof sdk.runTransaction;
export const writeBatch = (() => { throw new Error('Prévia: gravação bloqueada.'); }) as typeof sdk.writeBatch;
