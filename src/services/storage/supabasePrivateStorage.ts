import { auth } from '../../lib/firebase';
import { createPhotoTransport } from '../../../cloudflare/storage-rest.mjs';

type Bucket = 'service-orders' | 'portfolio';
type ObjectRef = { bucket: Bucket; path: string };

function settings() {
  const origin = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const key = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '');
  const mode = import.meta.env.VITE_RA_ERP_INTEGRATION || '';
  const hostname = window.location.hostname;
  const local = mode === 'local-fixture' && ['127.0.0.1','localhost'].includes(hostname) && origin === 'https://synthetic.supabase.co';
  const isolated = mode === 'isolated-preview' && hostname === 'erp-integracao.ra-erp-validacao.pages.dev' && origin === 'https://ejdpmcheqlvvqwrredds.supabase.co';
  if ((!local && !isolated) || !key.startsWith('sb_publishable_')) {
    throw new Error('Armazenamento bloqueado fora do ambiente isolado de integração.');
  }
  return { origin, key, mode: local ? 'isolated-test' : 'isolated-live' };
}

async function transport() {
  const config = settings();
  const user = auth.currentUser;
  if (!user) throw new Error('Faça login novamente para acessar os anexos.');
  const result = await user.getIdTokenResult();
  // The existing Firebase claim was already validated in the separate photo
  // test. No session endpoint is allowed to grant or change claims here.
  if (result.claims.role !== 'authenticated') throw new Error('Permissão de armazenamento indisponível. Faça login novamente.');
  if (auth.currentUser?.uid !== user.uid) throw new Error('A sessão mudou. Faça login novamente.');
  return createPhotoTransport({
    origin:config.origin, publishableKey:config.key, verifiedUid:user.uid,
    idToken:result.token, mode:config.mode,
    network:(url: string, init: RequestInit) => fetch(url, {...init, cache:'no-store'}),
  });
}

/** Private references are persisted; five-minute URLs are used only to display. */
export const supabasePrivateStorage = {
  async upload(file: Blob, ref: ObjectRef): Promise<string> {
    return (await transport()).upload(file, ref);
  },
  async resolveForOwner(reference: string): Promise<string> {
    return (await transport()).sign(reference);
  },
  async remove(reference: string): Promise<void> {
    await (await transport()).remove(reference);
  },
};
