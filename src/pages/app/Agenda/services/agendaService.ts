import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  deleteDoc,
  updateDoc,
  doc,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../../../../lib/firebase';
import { AgendaEvent, AgendaEventFormData } from '../types/agenda.types';
import { urlBase64ToUint8Array } from '../utils/agendaUtils';

function validateEvent(form: AgendaEventFormData): number {
  const date = new Date(form.date).getTime();
  if (!form.title.trim() || form.title.trim().length > 200 || form.description.length > 2000) throw new Error('Confira o título e a descrição.');
  if (!form.date || !Number.isFinite(date) || date <= 0) throw new Error('Informe uma data e hora válidas.');
  if (!['service', 'visit', 'reminder'].includes(form.type) ||
      !['none', 'daily', 'weekly', 'monthly'].includes(form.recurrence) ||
      !['none', 'at_event', '5_min', '15_min', '1_hour', '24_hours'].includes(form.notifyTime)) throw new Error('Confira as opções de agendamento.');
  return date;
}
export const agendaService = {
  /**
   * Subscribes to real-time agenda events for a specific user ID.
   */
  subscribeToAgenda(
    userId: string,
    onSuccess: (events: AgendaEvent[]) => void,
    onError?: (error: any) => void
  ): Unsubscribe {
    const q = query(collection(db, 'agenda'), where('userId', '==', userId));
    return onSnapshot(
      q,
      (snapshot) => {
        const evts = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as AgendaEvent[];
        evts.sort((a, b) => a.date - b.date);
        onSuccess(evts);
      },
      (error) => {
        console.error('Agenda listener failed', error.code);
        if (onError) onError(error);
      }
    );
  },

  /**
   * Adds a new event to the agenda collection in Firestore.
   */
  async addEvent(userId: string, form: AgendaEventFormData): Promise<string> {
    if (auth.currentUser?.uid !== userId) throw new Error('Sessão inválida.');
    const timestamp = validateEvent(form);
    const docRef = await addDoc(collection(db, 'agenda'), {
      userId,
      title: form.title.trim(),
      description: form.description,
      date: timestamp,
      type: form.type,
      recurrence: form.recurrence,
      notifyTime: form.notifyTime,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    return docRef.id;
  },

  /**
   * Updates an existing agenda event.
   */
  async updateEvent(
    eventId: string,
    form: AgendaEventFormData
  ): Promise<void> {
    const timestamp = validateEvent(form);

    await updateDoc(doc(db, 'agenda', eventId), {
      title: form.title.trim(),
      description: form.description,
      date: timestamp,
      type: form.type,
      recurrence: form.recurrence,
      notifyTime: form.notifyTime,
      updatedAt: Date.now(),
    });
  },

  /**
   * Deletes an event from the agenda collection in Firestore.
   */
  async deleteEvent(eventId: string): Promise<void> {
    const eventRef = doc(db, 'agenda', eventId);
    await deleteDoc(eventRef);
  },

  /**
   * Safely retrieves an active Service Worker registration with a timeout so it never hangs.
   */
  async getSafeServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return null;
    }
    try {
      const existing = await navigator.serviceWorker.getRegistration();
      if (existing && existing.active) {
        return existing;
      }
      const timeoutPromise = new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), 10000)
      );
      return await Promise.race([navigator.serviceWorker.ready, timeoutPromise]);
    } catch {
      return null;
    }
  },

  /**
   * Triggers a local notification safely (using ServiceWorker on iOS/iPadOS/mobile and Notification constructor as fallback).
   */
  async showLocalNotification(title: string, body: string): Promise<boolean> {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted'
    ) {
      return false;
    }

    try {
      const reg = await this.getSafeServiceWorkerRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/favicon.png',
          badge: '/favicon.png',
        });
        return true;
      }
    } catch {
      // Fallback to Notification constructor below
    }

    try {
      new Notification(title, {
        body,
        icon: '/favicon.png',
      });
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Subscribes the user to Web Push Notifications.
   */
  async subscribeToPushNotifications(
    uid: string
  ): Promise<{ subscribed: boolean; message?: string }> {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return {
        subscribed: false,
        message: 'Notificações locais ativas (Web Push em segundo plano indisponível neste navegador).',
      };
    }

    if (auth.currentUser?.uid !== uid) return { subscribed: false, message: 'Sessão inválida.' };
    try {
      // 1. Fetch public VAPID key
      const res = await fetch('/api/notifications/vapid-public-key');
      if (!res.ok) throw new Error('Falha ao buscar chave VAPID pública');
      const { publicKey } = await res.json();
      if (!publicKey) {
        return {
          subscribed: false,
          message: 'Push indisponível: chave VAPID não configurada.',
        };
      }

      // 2. Wait safely for Service Worker registration
      const registration = await this.getSafeServiceWorkerRegistration();
      if (!registration || !registration.pushManager) {
        return {
          subscribed: false,
          message: 'Push indisponível: aplicativo ainda não inicializou. Reabra e tente novamente.',
        };
      }

      // 3. Reuse existing subscription or create a new one
      let subscription = await registration.pushManager.getSubscription();
      if (subscription && subscription.options.applicationServerKey) {
        const current = new Uint8Array(subscription.options.applicationServerKey);
        const expected = urlBase64ToUint8Array(publicKey);
        if (current.length !== expected.length || current.some((v, i) => v !== expected[i])) {
          await subscription.unsubscribe();
          subscription = null;
        }
      }
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      // 4. Send subscription to server with Firebase ID token
      if (auth.currentUser?.uid !== uid) return { subscribed: false, message: 'Sessão alterada. Entre novamente.' };
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) return { subscribed: false, message: 'Faça login antes de ativar o Push.' };
      const subscribeRes = await fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          subscription,
          userId: uid,
        }),
      });

      if (!subscribeRes.ok) {
        return {
          subscribed: false,
          message: 'O servidor não confirmou o registro de Push. Tente conectar novamente.',
        };
      }

      console.log('[PWA] Inscrição de push registrada com sucesso no backend.');
      return {
        subscribed: true,
        message: 'Notificações push sincronizadas com sucesso!',
      };
    } catch (error) {
      console.warn('[PWA] Aviso ao assinar notificações push:', error);
      return {
        subscribed: false,
        message: 'O servidor não confirmou o registro de Push. Tente conectar novamente.',
      };
    }
  },

  /**
   * Sends a test push notification request to the backend or triggers local fallback.
   */
  async testPushNotification(
    uid: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken || auth.currentUser?.uid !== uid) throw new Error('Sessão Firebase ausente');
      const registration = await this.getSafeServiceWorkerRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) throw new Error('Dispositivo não registrado.');
      const response = await fetch('/api/notifications/test-push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          title: 'Teste RA Elétrica & Automação',
          body: 'Este é um alerta push REAL em tempo real!',
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (response.ok && result.sentCount > 0) {
        return {
          success: true,
          message: 'Servidor aceitou o envio para este dispositivo. Confirme se recebeu a notificação.',
        };
      }
    } catch (error) {
      console.warn(
        '[PWA] Falha no teste de push do servidor, tentando fallback local:',
        error
      );
    }

    return {
      success: false,
      message: 'Não foi possível confirmar o envio de Push neste dispositivo.',
    };
  },
};
