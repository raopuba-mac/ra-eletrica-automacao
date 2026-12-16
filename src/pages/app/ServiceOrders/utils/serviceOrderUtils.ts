import { doc, getDocFromServer, runTransaction } from 'firebase/firestore';
import { db } from '../../../../lib/firebase';
import { resolveOwnerMedia } from '../../../../services/storage/mediaAccess';
import { ServiceOrderStatus, Client, ServiceOrder } from '../types/serviceOrder.types';
import { FinancialTransaction } from '../../Financial/types/financial.types';
import { getDerivedStatus } from '../../Financial/utils/financialUtils';
import { createSecureShareToken } from '../../../../lib/secureToken';

export const statusColors: Record<ServiceOrderStatus, string> = {
  scheduled: 'bg-yellow-100 text-yellow-800',
  in_progress: 'bg-blue-100 text-blue-800',
  completed: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800'
};

export const statusNames: Record<ServiceOrderStatus, string> = {
  scheduled: 'Agendado',
  in_progress: 'Em Andamento',
  completed: 'Concluído',
  cancelled: 'Cancelado'
};

export const sanitizeForPDF = (text: string): string => {
  if (!text) return '';
  return text
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{1F000}-\u{1F0FF}]/gu, '') // Remove wide emojis
    .replace(/[\u2022\u2023\u25B8\u2043\u2219]/g, '-') // Replace bullets with dash
    .replace(/[\u2018\u2019\u201A\u201B\u2039\u203A]/g, "'") // Replace smart single quotes
    .replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g, '"') // Replace smart double quotes
    .replace(/[\u2013\u2014]/g, '-') // Replace em/en dashes
    .replace(/[^\x00-\xFF\n\r]/g, ''); // Strip remaining non-Latin1 characters
};

export const getBase64ImageFromUrl = async (imageUrl: string): Promise<string> => {
  try {
    const res = await fetch(await resolveOwnerMedia(imageUrl));
    if (!res.ok) throw new Error('Imagem indisponível');
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.error("Error loading image as base64", e);
    return '';
  }
};

export const getClientName = (clients: Client[], clientId: string): string => {
  return clients.find(c => c.id === clientId)?.name || 'Desconhecido';
};

export const shareWhatsApp = async (
  order: ServiceOrder,
  clients: Client[],
  financialTx?: FinancialTransaction | null
): Promise<{ whatsappUrl: string; documentUrl: string } | null> => {
  const client = clients.find(c => c.id === order.clientId);
  if (!client || !client.phone) {
    throw new Error('Cliente não encontrado ou sem telefone cadastrado.');
  }

  const digits = client.phone.replace(/\D/g, '');
  const phone = digits.length === 10 || digits.length === 11 ? '55' + digits : digits;
  let text = '';

  const derivedTxStatus = financialTx ? getDerivedStatus(financialTx) : null;
  if (financialTx && (derivedTxStatus === 'pending' || derivedTxStatus === 'overdue')) {
    const formattedAmount = Number(financialTx.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
    const dueDateStr = new Date(financialTx.dueDate).toLocaleDateString('pt-BR');
    text = `Olá, ${client.name}! Tudo bem?\n\nSegue a cobrança referente à Ordem de Serviço *#${order.id.slice(0, 8).toUpperCase()}*:\n\n🛠 *Descrição:* ${order.description}\n💰 *Valor:* R$ ${formattedAmount}\n📅 *Vencimento:* ${dueDateStr}\n\nQualquer dúvida estou à disposição para envio da chave PIX ou dados bancários!`;
  } else {
    if (order.status !== 'completed') {
      throw new Error('Conclua a OS antes de compartilhar o comprovante.');
    }

      const ref = doc(db, 'serviceOrders', order.id);
      const snapshot = await getDocFromServer(ref).catch(() => {
        throw new Error('Não foi possível consultar a OS no Firestore. Confira a conexão e a sessão do ERP.');
      });
      if (!snapshot.exists() || snapshot.data().status !== 'completed') {
        throw new Error('A OS não está concluída ou não está mais disponível.');
      }
      const validToken = (value: unknown): value is string =>
        typeof value === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(value);
      let token = snapshot.data().shareToken;
      if (!validToken(token)) {
        token = await runTransaction(db, async transaction => {
          const current = await transaction.get(ref);
          if (!current.exists() || current.data().status !== 'completed') {
            throw new Error('A OS não está concluída ou não está mais disponível.');
          }
          const existing = current.data().shareToken;
          if (validToken(existing)) return existing;
          const created = createSecureShareToken();
          transaction.update(ref, { shareToken: created, updatedAt: Date.now() });
          return created;
        });
      }

      // Never send a document link before the public endpoint accepts it.
      let response: Response;
      try {
        // Preserve only same-origin deployment cookies; the public API still
        // requires the OS token and never relies on Firebase login.
        response = await fetch(`/api/public/os/${encodeURIComponent(order.id)}?token=${encodeURIComponent(token)}`, {
          cache: 'no-store', credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        });
      } catch {
        throw new Error('Falha de conexão com a API pública da OS. Verifique a disponibilidade do Preview no Vercel.');
      }
      if (response.redirected || !response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('A API pública retornou uma página em vez do comprovante. Verifique a proteção do Preview no Vercel.');
      }
      if (!response.ok) {
        if (response.status === 403) throw new Error('O servidor recusou o link da OS (403). Nenhuma mensagem foi enviada. Não altere as permissões.');
        if (response.status === 503) throw new Error('O comprovante está temporariamente indisponível (503). Nenhuma mensagem foi enviada.');
        throw new Error(`Não foi possível validar o comprovante (HTTP ${response.status}).`);
      }
      const verified = await response.json();
      if (verified.id !== order.id || verified.status !== 'completed') {
        throw new Error('O servidor não confirmou a OS correta.');
      }
      const docUrl = window.location.origin + `/os/${encodeURIComponent(order.id)}?token=${encodeURIComponent(token)}`;
      const price = order.finalPrice ? `\n\n💰 *Valor do Investimento:* R$ ${Number(order.finalPrice).toLocaleString('pt-BR', {minimumFractionDigits: 2})}` : '';
      text = `Olá, ${client.name}! Tudo bem?\n\nA sua Ordem de Serviço foi atualizada para *Concluída*!\n\n🛠 *Descrição:* ${order.description}${price}\n\n✅ *Veja o comprovante completo com fotos de antes/depois no link abaixo:*\n${docUrl}\n\nMuito obrigado pela preferência!`;
      return { whatsappUrl: `https://wa.me/${phone}?text=${encodeURIComponent(text)}`, documentUrl: docUrl };
  }

  const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
  return null;
};
