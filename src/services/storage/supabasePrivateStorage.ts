import { auth } from '../../lib/firebase';

type Bucket = 'service-orders' | 'portfolio';
type ObjectRef = { bucket: Bucket; path: string };
const MB = 1024 * 1024;
const allowedImages = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']);
const allowedVideos = new Set(['video/mp4', 'video/quicktime', 'video/webm']);

function settings() {
  const origin = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const key = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '');
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(origin) || !key.startsWith('sb_publishable_')) {
    throw new Error('Armazenamento Supabase não configurado neste ambiente.');
  }
  return { origin, key, base: origin + '/storage/v1' };
}

function validateRef(ref: ObjectRef, uid: string) {
  const parts = ref.path.split('/');
  if (!['service-orders', 'portfolio'].includes(ref.bucket) ||
      parts.length < 3 || parts[0] !== uid ||
      parts.some(part => !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part))) {
    throw new Error('Caminho de armazenamento inválido.');
  }
  return ref.bucket + '/' + parts.map(encodeURIComponent).join('/');
}

async function session() {
  const config = settings();
  const user = auth.currentUser;
  if (!user) throw new Error('Faça login novamente para acessar os anexos.');
  let result = await user.getIdTokenResult();
  if (result.claims.role !== 'authenticated') {
    const response = await fetch('/api/storage/session', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + result.token },
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('Não foi possível autorizar o armazenamento (' + response.status + ').');
    result = await user.getIdTokenResult(true);
    if (result.claims.role !== 'authenticated') throw new Error('Permissão de armazenamento ainda indisponível.');
  }
  if (auth.currentUser?.uid !== user.uid) throw new Error('A sessão mudou. Faça login novamente.');
  return { ...config, uid: user.uid, headers: { apikey: config.key, Authorization: 'Bearer ' + result.token } };
}

function parseReference(value: string): ObjectRef {
  const { base } = settings();
  const prefix = base + '/object/authenticated/';
  if (!value.startsWith(prefix) || /[?#]/.test(value)) throw new Error('Referência de arquivo inválida.');
  const [bucket, ...parts] = value.slice(prefix.length).split('/');
  if (bucket !== 'service-orders' && bucket !== 'portfolio') throw new Error('Armazenamento inválido.');
  return { bucket, path: parts.map(decodeURIComponent).join('/') };
}

/**
 * Private media transport. Persist only the authenticated object reference in
 * Firestore. Resolve a short-lived URL when displaying authorized media.
 * Never persist the signed URL or expose the Firebase ID token in a URL.
 */
export const supabasePrivateStorage = {
  async upload(file: Blob, ref: ObjectRef): Promise<string> {
    const isImage = allowedImages.has(file.type);
    const isVideo = allowedVideos.has(file.type);
    if ((!isImage && !isVideo) || file.size <= 0 || file.size > (isImage ? 10 : 50) * MB) {
      throw new Error('Arquivo inválido: imagens até 10 MB ou vídeos até 50 MB.');
    }
    const s = await session();
    const path = validateRef(ref, s.uid);
    const response = await fetch(s.base + '/object/' + path, {
      method: 'POST',
      headers: { ...s.headers, 'Content-Type': file.type, 'x-upsert': 'false' },
      body: file,
    });
    if (!response.ok) throw new Error('Falha no envio ao Supabase (' + response.status + ').');
    return s.base + '/object/authenticated/' + path;
  },

  async resolveForOwner(reference: string): Promise<string> {
    const ref = parseReference(reference);
    const s = await session();
    const path = validateRef(ref, s.uid);
    const response = await fetch(s.base + '/object/sign/' + path, {
      method: 'POST',
      headers: { ...s.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 300 }),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('Falha ao autorizar visualização (' + response.status + ').');
    const data = await response.json();
    const signedPath = data.signedURL;
    if (typeof signedPath !== 'string' || !signedPath.startsWith('/object/sign/' + path + '?')) {
      throw new Error('Resposta de armazenamento inválida.');
    }
    return s.base + signedPath;
  },

  async remove(reference: string): Promise<void> {
    const ref = parseReference(reference);
    const s = await session();
    validateRef(ref, s.uid);
    const response = await fetch(s.base + '/object/' + ref.bucket, {
      method: 'DELETE',
      headers: { ...s.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [ref.path] }),
    });
    if (!response.ok) throw new Error('Falha ao excluir anexo (' + response.status + ').');
  },
};
