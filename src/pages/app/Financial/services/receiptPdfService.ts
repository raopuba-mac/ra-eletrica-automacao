import jsPDF from 'jspdf';
import { doc, getDocFromServer } from 'firebase/firestore';
import { auth, db } from '../../../../lib/firebase';
import { addOfficialPdfLogo, drawOfficialPdfHeaderLine, drawOfficialPdfFooter } from '../../../../lib/officialPdfBrand';
import { formatCurrency, formatDateMs } from '../utils/financialUtils';

const methods: Record<string, string> = {
  pix: 'Pix', cash: 'Dinheiro', card: 'Cartão', transfer: 'Transferência', other: 'Outro',
};
const origins: Record<string, string> = {
  manual: 'Receita manual', service_order: 'Ordem de Serviço', quote: 'Orçamento',
};

// Read-only eligibility check. A reprint never creates or modifies a payment.
export async function generateFinancialReceipt(transactionId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !transactionId) throw new Error('Entre novamente para emitir o recibo.');
  const snap = await getDocFromServer(doc(db, 'financial_transactions', transactionId));
  if (!snap.exists() || snap.data().userId !== uid) throw new Error('Lançamento não encontrado.');
  const t = snap.data();
  if (t.type !== 'income' || t.status !== 'paid') throw new Error('Somente receitas com pagamento confirmado podem gerar recibo.');
  const amount = Number(t.amount);
  const paymentDate = Number(t.paymentDate);
  const clientName = typeof t.clientName === 'string' ? t.clientName.trim() : '';
  const description = typeof t.description === 'string' ? t.description.trim() : '';
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(paymentDate) ||
      paymentDate <= 0 || !Number.isFinite(new Date(paymentDate).getTime()) ||
      !clientName || !description || !Object.prototype.hasOwnProperty.call(methods, t.paymentMethod)) {
    throw new Error('Confira cliente, descrição, valor, data e forma de pagamento antes de emitir.');
  }
  const profile = await getDocFromServer(doc(db, 'users', uid));
  const info = profile.data() ?? {};
  const company = String(info.companyName || 'RA | Elétrica & Automação');
  const contact = String(info.whatsappInfo || info.phone || '');
  const receiptId = 'REC-' + snap.id;
  const displayId = 'REC-' + snap.id.slice(0, 12);
  const pdf = new jsPDF();
  pdf.setProperties({ title: 'Recibo de pagamento ' + receiptId, author: company });
  await addOfficialPdfLogo(pdf);
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(20);
  pdf.text('RECIBO DE PAGAMENTO', 14, 23);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(displayId, 14, 31);
  drawOfficialPdfHeaderLine(pdf);

  let y = 53;
  function field(label: string, value: string) {
    if (y > 245) { pdf.addPage(); y = 20; }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(71, 85, 105);
    pdf.text(label, 14, y);
    y += 6;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 42);
    const lines = pdf.splitTextToSize(value, 182) as string[];
    for (const line of lines) {
      if (y > 257) { pdf.addPage(); y = 20; }
      pdf.text(line, 14, y);
      y += 5;
    }
    y += 7;
  }

  field('RECEBEMOS DE', clientName);
  field('REFERENTE A', description);
  field('DATA DO PAGAMENTO', formatDateMs(paymentDate));
  field('FORMA DE PAGAMENTO', methods[t.paymentMethod]);
  const originProtocol = t.originId ? String(t.originId).slice(0, 8).toUpperCase() : '';
  field('ORIGEM DO LANÇAMENTO', (origins[t.origin] || 'Receita') + (originProtocol ? ' - Protocolo: ' + originProtocol : ''));
  if (y > 205) { pdf.addPage(); y = 20; }
  pdf.setFillColor(240, 246, 255);
  pdf.roundedRect(14, y, 182, 24, 3, 3, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(30, 64, 175);
  pdf.setFontSize(10);
  pdf.text('VALOR RECEBIDO', 20, y + 8);
  pdf.setFontSize(19);
  pdf.text(formatCurrency(amount).replace(/\u00a0/g, ' '), 20, y + 18);
  y += 34;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(15, 23, 42);
  const declaration = pdf.splitTextToSize('Declaramos o recebimento do valor acima, referente exclusivamente ao lançamento identificado neste recibo.', 182);
  if (y > 245) { pdf.addPage(); y = 20; }
  pdf.text(declaration, 14, y);
  y += declaration.length * 5 + 10;
  if (y > 238) { pdf.addPage(); y = 20; }
  field('EMITENTE', company);
  drawOfficialPdfFooter(pdf, company, contact, auth.currentUser?.email || '',
    'Documento não fiscal. Emissão: ' + new Date().toLocaleDateString('pt-BR') + ' | RA ERP 5.0');
  // Re-check server status and receipt fields after asynchronous asset loading.
  const current = await getDocFromServer(doc(db, 'financial_transactions', transactionId));
  if (auth.currentUser?.uid !== uid || !current.exists() || current.data().userId !== uid ||
      current.data().status !== 'paid' || current.data().type !== 'income' ||
      current.data().updatedAt !== t.updatedAt) {
    throw new Error('O lançamento foi alterado. Atualize a página e tente novamente.');
  }
  pdf.save(receiptId.replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf');
}
