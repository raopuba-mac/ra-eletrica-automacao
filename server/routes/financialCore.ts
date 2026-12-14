import { Router, Response } from 'express';
import { createHash } from 'node:crypto';
import type { AuthenticatedRequest } from '../middleware/authCore.js';
import type { RequestHandler } from 'express';
import type { Firestore } from 'firebase-admin/firestore';

import { isFinancialDay, validFinancialAmount, isFinancialPaymentMethod } from '../../src/lib/financialIntegrity.js';

export function createFinancialRouter(authenticateFirebaseUser: RequestHandler, getServerDb: () => Firestore) {
const router = Router();
const validId = (v: unknown): v is string => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);

router.post('/financial/os-receivable', authenticateFirebaseUser, async (req: AuthenticatedRequest, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const uid = req.user?.uid;
  if (!uid) return res.status(401).json({ message: 'Sessão inválida.' });
  const { orderId, description, category, amount, dueDate, paymentMethod, notes } = req.body || {};
  if (!validId(orderId) || typeof description !== 'string' || !description.trim() || description.length > 500 ||
      typeof category !== 'string' || !category.trim() || category.length > 100 ||
      typeof amount !== 'number' || !validFinancialAmount(amount) ||
      typeof dueDate !== 'number' || !isFinancialDay(dueDate) ||
      (paymentMethod != null && !isFinancialPaymentMethod(paymentMethod)) ||
      (notes != null && (typeof notes !== 'string' || notes.length > 1000))) {
    return res.status(400).json({ message: 'Confira os dados da conta a receber.' });
  }
  try {
    const db = getServerDb();
    const collection = db.collection('financial_transactions');
    const orderRef = db.collection('serviceOrders').doc(orderId);
    // A per-owner/order lock serializes concurrent requests, including the first one.
    const lock = db.collection('financial_os_locks').doc(createHash('sha256').update(JSON.stringify([uid, orderId])).digest('hex'));
    const newRef = collection.doc();
    const id = await db.runTransaction(async tx => {
      await tx.get(lock);
      const order = (await tx.get(orderRef)).data();
      if (!order || order.userId !== uid) throw new Error('NOT_FOUND');
      const existing = await tx.get(collection.where('userId', '==', uid).where('origin', '==', 'service_order').where('originId', '==', orderId));
      if (existing.docs.some(d => d.data().status !== 'canceled')) throw new Error('ALREADY_LINKED');
      let clientId: string | null = null;
      let clientName: string | null = null;
      if (validId(order.clientId)) {
        const client = (await tx.get(db.collection('clients').doc(order.clientId))).data();
        if (client?.userId === uid && typeof client.name === 'string') {
          clientId = order.clientId;
          clientName = client.name.slice(0, 150);
        }
      }
      const now = Date.now();
      tx.create(newRef, { userId: uid, type: 'income', origin: 'service_order', originId: orderId,
        clientId, clientName, description: description.trim(), category, amount: Math.round(amount * 100) / 100,
        dueDate, status: 'pending', paymentDate: null, paymentMethod: paymentMethod ?? null,
        notes: notes ?? null, createdAt: now, updatedAt: now });
      tx.set(lock, { userId: uid, orderId, transactionId: newRef.id, updatedAt: now });
      return newRef.id;
    });
    return res.status(201).json({ id });
  } catch (error: any) {
    if (error?.message === 'NOT_FOUND') return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
    if (error?.message === 'ALREADY_LINKED') return res.status(409).json({ message: 'Esta Ordem de Serviço já possui uma receita vinculada.' });
    console.error('[Financial] OS receivable failed', error?.code || 'unknown');
    return res.status(503).json({ message: 'Não foi possível gerar a receita. Tente novamente.' });
  }
});
return router;
}
