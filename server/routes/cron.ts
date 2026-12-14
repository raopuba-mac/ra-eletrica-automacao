import { getServerDb } from '../services/adminFirebase.js';
import { runAllAutomations, runPreviewAgendaReminders } from '../services/scheduler.service.js';
import { createCronRouter } from './cronCore.js';
export default createCronRouter({
  env: process.env,
  health: () => getServerDb().collection('push_subscriptions').limit(1).get(),
  runAll: runAllAutomations,
  runAgenda: runPreviewAgendaReminders,
});
