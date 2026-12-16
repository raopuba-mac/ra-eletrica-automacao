import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { AlertTriangle, Zap, Loader2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { PremiumRecordsTable, ORDER_STATUSES, recordDate } from './components/PremiumRecordsTable';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog';

import { useServiceOrders } from './ServiceOrders/hooks/useServiceOrders';
import { generateServiceOrderPDF } from './ServiceOrders/services/serviceOrderPdfService';
import { shareWhatsApp } from './ServiceOrders/utils/serviceOrderUtils';
import { getDerivedStatus } from './Financial/utils/financialUtils';
import { ServiceOrderCard } from './ServiceOrders/components/ServiceOrderCard';
import { ServiceOrderForm } from './ServiceOrders/components/ServiceOrderForm';
import { ServiceOrderPDF } from './ServiceOrders/components/ServiceOrderPDF';
import { ServiceOrder, ServiceOrderFormData } from './ServiceOrders/types/serviceOrder.types';
import { GenerateOSReceivableModal, GenerateOSReceivableFormData } from './ServiceOrders/components/GenerateOSReceivableModal';
import { FinancialPayModal } from './Financial/components/FinancialPayModal';
import { FinancialToast } from './Financial/components/FinancialToast';
import { FinancialTransaction, PaymentFormData } from './Financial/types/financial.types';

export default function ServiceOrders() {
  const navigate = useNavigate();
  const {
    user,
    orders,
    clients,
    saveServiceOrder,
    deleteServiceOrder,
    getLinkedFinancialTransaction,
    createOSReceivable,
    registerPaymentForOS,
  } = useServiceOrders();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [isPdfSelectOpen, setIsPdfSelectOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<ServiceOrder | null>(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState('');
  const [shareResult, setShareResult] = useState<{ whatsappUrl: string; documentUrl: string } | null>(null);

  // Financial Integration Modals State
  const [orderForReceivable, setOrderForReceivable] = useState<ServiceOrder | null>(null);
  const [isReceivableModalOpen, setIsReceivableModalOpen] = useState(false);

  const [transactionToPay, setTransactionToPay] = useState<FinancialTransaction | null>(null);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);

  const [toast, setToast] = useState<{ show: boolean; message: string; type: 'success' | 'error' }>({
    show: false,
    message: '',
    type: 'success',
  });

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ show: true, message, type });
  };

  const handleFormSubmit = async (
    formData: ServiceOrderFormData,
    photos: string[],
    photosAfter: string[]
  ) => {
    await saveServiceOrder(editingOrder, formData, photos, photosAfter);
    setEditingOrder(null);
  };

  const confirmDelete = (id: string) => {
    setOrderToDelete(id);
    setIsConfirmDeleteOpen(true);
  };

  const handleDelete = async () => {
    if (!orderToDelete) return;
    await deleteServiceOrder(orderToDelete);
    setIsConfirmDeleteOpen(false);
    setOrderToDelete(null);
  };

  const openEdit = (order: ServiceOrder) => {
    setEditingOrder(order);
    setIsDialogOpen(true);
  };

  const openCreate = () => {
    setEditingOrder(null);
    setIsDialogOpen(true);
  };

  const handleGeneratePdf = (order: ServiceOrder) => {
    generateServiceOrderPDF(order, clients, user);
  };

  const handleShareWhatsApp = async (order: ServiceOrder, financialTx?: FinancialTransaction | null) => {
    if (shareBusy) return;
    const status = financialTx ? getDerivedStatus(financialTx) : null;
    if (status === 'pending' || status === 'overdue') {
      try { await shareWhatsApp(order, clients, financialTx); }
      catch (error) { showToast(error instanceof Error ? error.message : 'Não foi possível abrir o WhatsApp.', 'error'); }
      return;
    }
    setShareResult(null);
    setShareError('');
    setShareBusy(true);
    setShareOpen(true);
    try {
      const result = await shareWhatsApp(order, clients, financialTx);
      if (!result) throw new Error('Comprovante indisponível.');
      setShareResult(result);
    } catch (error) {
      setShareError(error instanceof Error ? error.message : 'Não foi possível validar o comprovante.');
    } finally {
      setShareBusy(false);
    }
  };

  // Financial handlers
  const handleOpenGenerateReceivable = (order: ServiceOrder) => {
    setOrderForReceivable(order);
    setIsReceivableModalOpen(true);
  };

  const handleSubmitOSReceivable = async (formData: GenerateOSReceivableFormData) => {
    if (!orderForReceivable) return;
    await createOSReceivable(orderForReceivable, formData);
    showToast('Conta a Receber gerada com sucesso no Financeiro!', 'success');
  };

  const handleOpenRegisterPayment = (tx: FinancialTransaction) => {
    setTransactionToPay(tx);
    setIsPayModalOpen(true);
  };

  const handleConfirmPay = async (paymentData: PaymentFormData) => {
    if (!transactionToPay) return;
    await registerPaymentForOS(transactionToPay.id, paymentData);
    showToast('Pagamento confirmado e atualizado no Financeiro!', 'success');
  };

  const handleNavigateFinancial = () => {
    navigate('/app/financial');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ordens de Serviço"
        description="Acompanhe a execução dos serviços."
        action={
          <div className="flex flex-wrap items-center gap-4">
            <ServiceOrderPDF
              orders={orders}
              clients={clients}
              onGeneratePdf={handleGeneratePdf}
              isOpen={isPdfSelectOpen}
              onOpenChange={setIsPdfSelectOpen}
            />

            <ServiceOrderForm
              isOpen={isDialogOpen}
              onOpenChange={setIsDialogOpen}
              editingOrder={editingOrder}
              clients={clients}
              onSubmit={handleFormSubmit}
              onOpenCreate={openCreate}
            />
          </div>
        }
      />

      <PremiumRecordsTable statuses={ORDER_STATUSES} searchPlaceholder="Buscar ordens de serviço..." valueLabel="Serviço" dateLabel="Data" rows={orders.map(order=>({id:order.id,number:'#OS-'+order.id.slice(0,8).toUpperCase(),client:clients.find(c=>c.id===order.clientId)?.name||'Cliente',value:order.description||'—',status:order.status,date:recordDate(order.scheduledDate||order.createdAt),timestamp:order.createdAt||0,searchText:order.description||'',details:()=> <ServiceOrderCard order={order} clients={clients} index={0} financialTransaction={getLinkedFinancialTransaction(order.id)} onGeneratePdf={handleGeneratePdf} onConfirmDelete={confirmDelete} onEdit={openEdit} onShareWhatsApp={handleShareWhatsApp} onGenerateReceivable={handleOpenGenerateReceivable} onRegisterPayment={handleOpenRegisterPayment} onNavigateFinancial={handleNavigateFinancial}/> }))} />

      {/* Generate Receivable Modal */}
      <GenerateOSReceivableModal
        isOpen={isReceivableModalOpen}
        onOpenChange={setIsReceivableModalOpen}
        order={orderForReceivable}
        clients={clients}
        existingTransaction={
          orderForReceivable ? getLinkedFinancialTransaction(orderForReceivable.id) : null
        }
        onSubmit={handleSubmitOSReceivable}
      />

      {/* Pay Modal */}
      <FinancialPayModal
        isOpen={isPayModalOpen}
        onOpenChange={setIsPayModalOpen}
        transaction={transactionToPay}
        onConfirmPay={handleConfirmPay}
      />

      {/* Delete Confirmation Modal */}
      <Dialog open={isConfirmDeleteOpen} onOpenChange={setIsConfirmDeleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-5 h-5" /> Confirmar Exclusão
            </DialogTitle>
            <DialogDescription className="pt-2 font-medium">
              Tem certeza que deseja excluir esta Ordem de Serviço? Todos os dados vinculados, incluindo fotos anexadas, serão removidos permanentemente. (Lançamentos no financeiro permanecem arquivados caso existam).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-3 sm:gap-0">
            <Button variant="outline" className="flex-1 font-bold" onClick={() => setIsConfirmDeleteOpen(false)}>Cancelar</Button>
            <Button variant="destructive" className="flex-1 font-bold" onClick={handleDelete}>Excluir OS</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={shareOpen} onOpenChange={(open) => { if (!shareBusy) setShareOpen(open); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Compartilhar comprovante da OS</DialogTitle>
            <DialogDescription>O link precisa ser válido antes de ser enviado ao cliente.</DialogDescription>
          </DialogHeader>
          {shareBusy && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="w-4 h-4 animate-spin" /> Validando comprovante...</p>}
          {shareError && <p role="alert" className="text-sm text-rose-700 bg-rose-50 rounded-xl p-3">{shareError}</p>}
          {shareResult && <div className="space-y-3">
            <p className="text-sm text-emerald-700">Comprovante validado. Escolha como abrir:</p>
            <a href={shareResult.whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center bg-[#25D366] text-white font-bold rounded-xl">Abrir WhatsApp</a>
            <a href={shareResult.documentUrl} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center justify-center border rounded-xl font-semibold text-sm">Visualizar comprovante</a>
          </div>}
          <DialogFooter>
            <Button variant="outline" disabled={shareBusy} onClick={() => setShareOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Toast Notification */}
      <FinancialToast toast={toast} onClose={() => setToast((prev) => ({ ...prev, show: false }))} />
    </div>
  );
}
