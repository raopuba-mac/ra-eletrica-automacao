import { auth } from '../../lib/firebase';
import { supabasePrivateStorage } from './supabasePrivateStorage';

export function storageDiagnosticAvailable() {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
}

export async function runStorageDiagnostic(): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Faça login novamente.');
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível gerar a imagem de teste.');
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 0, 16, 16);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(value => value ? resolve(value) : reject(new Error('Imagem de teste indisponível.')), 'image/png');
  });
  const expected = new Uint8Array(await blob.arrayBuffer());
  const report: string[] = [];
  for (const bucket of ['service-orders', 'portfolio'] as const) {
    if (auth.currentUser?.uid !== uid) throw new Error('Sessão alterada. Faça login novamente.');
    let reference: string | undefined;
    let phase = 'envio';
    let failure = '';
    try {
      reference = await supabasePrivateStorage.upload(blob, {
        bucket,
        path: uid + '/integration-test/' + crypto.randomUUID() + '.png',
      });
      phase = 'bloqueio de leitura anônima';
      const anonymous = await fetch(reference.replace('/object/authenticated/', '/object/public/'), { cache: 'no-store' });
      if (anonymous.ok || ![400, 401, 403, 404].includes(anonymous.status)) {
        throw new Error('Não foi possível confirmar o bloqueio de leitura pública (' + anonymous.status + ').');
      }
      phase = 'geração de link temporário';
      const signed = await supabasePrivateStorage.resolveForOwner(reference);
      phase = 'leitura da imagem';
      const download = await fetch(signed, { cache: 'no-store' });
      if (!download.ok) throw new Error('Leitura falhou (' + download.status + ').');
      const bytes = new Uint8Array(await download.arrayBuffer());
      if (bytes.length !== expected.length || bytes.some((byte, i) => byte !== expected[i])) {
        throw new Error('O conteúdo recebido difere do original.');
      }
    } catch (error) {
      failure = phase + ': ' + (error instanceof Error ? error.message : 'Erro desconhecido');
    } finally {
      if (reference) {
        try {
          await supabasePrivateStorage.remove(reference);
        } catch {
          failure += (failure ? ' | ' : '') + 'Não foi possível remover a imagem de teste.';
        }
      }
    }
    report.push(bucket + ': ' + (failure || 'OK — envio, bloqueio público, leitura e remoção.'));
  }
  return report.join('\n');
}
