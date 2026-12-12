import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../../../components/AuthProvider';
import { handleFirestoreError, OperationType } from '../../../../lib/error';
import { agendaService } from '../services/agendaService';
import { AgendaEvent, AgendaEventFormData, EventToDelete } from '../types/agenda.types';

const INITIAL_FORM: AgendaEventFormData = {
  title: '',
  description: '',
  date: '',
  type: 'service',
  recurrence: 'none',
  notifyTime: 'none',
};

export function useAgenda() {
  const { user } = useAuth();
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const saveLock = useRef(false);
  const pushLock = useRef(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushRegistered, setPushRegistered] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [eventToDelete, setEventToDelete] = useState<EventToDelete | null>(null);
  const [form, setForm] = useState<AgendaEventFormData>(INITIAL_FORM);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<string>('default');
  const [isIosNonPwa, setIsIosNonPwa] = useState<boolean>(false);
  const [pushStatusMessage, setPushStatusMessage] = useState<{
    type: 'success' | 'info' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // Check notification support and permission on mount (without requesting automatically)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const ua = window.navigator.userAgent || '';
    const isIosDevice =
      /iPad|iPhone|iPod/i.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as any).standalone);

    if (isIosDevice && !isStandalone) {
      setIsIosNonPwa(true);
    }

    if (!('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }

    setNotificationPermission(Notification.permission);
  }, []);

  // Permission is not proof of successful server registration.
  useEffect(() => {
    setPushRegistered(false);
    setPushStatusMessage(null);
  }, [user?.uid]);

  useEffect(() => {
    setEvents([]);
    setLoadError(false);
    if (!user) return;
    return agendaService.subscribeToAgenda(user.uid, setEvents, () => setLoadError(true));
  }, [user?.uid]);

  const requestNotificationPermission = async () => {
    if (pushLock.current || !user) return;
    if (isIosNonPwa || !('Notification' in window)) {
      setPushStatusMessage({ type: 'warning', text: 'Para ativar no iPad/iPhone, abra o ERP pelo ícone adicionado à Tela de Início. Em outros dispositivos, use um navegador compatível.' });
      return;
    }
    pushLock.current = true;
    setPushBusy(true);
    setPushRegistered(false);
    try {
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission !== 'granted') {
        setPushStatusMessage({ type: 'warning', text: 'Permissão não concedida. Confira as configurações de notificações do dispositivo.' });
        return;
      }
      const result = await agendaService.subscribeToPushNotifications(user.uid);
      setPushRegistered(result.subscribed);
      setPushStatusMessage({ type: result.subscribed ? 'success' : 'warning', text: result.message || 'Registro não confirmado.' });
    } catch {
      setPushStatusMessage({ type: 'error', text: 'Não foi possível ativar o Push. Tente novamente.' });
    } finally {
      pushLock.current = false;
      setPushBusy(false);
    }
  };

  const testPushNotification = async () => {
    if (!user || !pushRegistered || pushLock.current) return;
    pushLock.current = true;
    setPushBusy(true);
    try {
      const res = await agendaService.testPushNotification(user.uid);
      setPushStatusMessage({ type: res.success ? 'success' : 'warning', text: res.message });
    } finally {
      pushLock.current = false;
      setPushBusy(false);
    }
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setFormError('');
    setEditingEventId(null);
  };

  const startEditing = (evt: AgendaEvent) => {
    const date = new Date(evt.date);
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);

    setForm({
      title: evt.title,
      description: evt.description || '',
      date: localDate,
      type: evt.type,
      recurrence: evt.recurrence || 'none',
      notifyTime: evt.notifyTime || 'none',
    });
    setFormError('');
    setEditingEventId(evt.id);
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setFormError('');
    try {
      if (editingEventId) {
        await agendaService.updateEvent(editingEventId, form);
      } else {
        await agendaService.addEvent(user.uid, form);
      }
      setIsDialogOpen(false);
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível salvar o compromisso. Tente novamente.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!eventToDelete) return;
    try {
      await agendaService.deleteEvent(eventToDelete.id);
      setEventToDelete(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'agenda');
    }
  };

  return {
    user,
    events,
    isDialogOpen,
    setIsDialogOpen,
    eventToDelete,
    setEventToDelete,
    form,
    setForm,
    notificationPermission,
    isIosNonPwa,
    pushStatusMessage,
    pushRegistered,
    pushBusy,
    saving,
    formError,
    loadError,
    requestNotificationPermission,
    testPushNotification,
    resetForm,
    editingEventId,
    startEditing,
    handleSubmit,
    confirmDelete,
  };
}
