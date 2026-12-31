import * as sdk from 'firebase/storage';
export * from 'firebase/storage';
const blocked = () => Promise.reject(Object.assign(new Error('Prévia de validação: envio e exclusão de arquivos bloqueados.'), {code:'storage/unauthorized'}));
export const uploadBytes = blocked as typeof sdk.uploadBytes;
export const deleteObject = blocked as typeof sdk.deleteObject;
export const uploadBytesResumable = (() => {throw new Error('Prévia: envio bloqueado.');}) as typeof sdk.uploadBytesResumable;
export const uploadString = blocked as typeof sdk.uploadString;
export const updateMetadata = blocked as typeof sdk.updateMetadata;
