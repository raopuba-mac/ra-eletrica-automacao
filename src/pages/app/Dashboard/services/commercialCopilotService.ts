import { CommercialCopilotResult } from '../types/dashboard.types';
import { auth } from '../../../../lib/firebase';
import { requestCommercialAnalysis } from '../../../../../cloudflare/copilot-client.mjs';

export async function fetchCommercialCopilotAnalysis(payload: {
  leads: any[];
  quotes: any[];
  activeOrders: any[];
  metrics: any;
  customPrompt?: string;
}): Promise<CommercialCopilotResult> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sessão expirada. Faça login novamente.');
  const token = await user.getIdToken();
  if (auth.currentUser?.uid !== user.uid) throw new Error('A sessão mudou. Faça login novamente.');
  return requestCommercialAnalysis({ payload, idToken:token });
}
