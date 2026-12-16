import type { BackupPreviewSummary, BackupCounts } from '../types/settings.types.js';

// Pure validation: no Firebase, browser state or network dependencies.
export function validateBackupV2(fileContent: string, userId: string): BackupPreviewSummary {
    if (!userId) throw new Error('Sessão inválida.');
    let parsed: any;
    try {
      parsed = JSON.parse(fileContent);
    } catch {
      throw new Error(
        'Arquivo de backup inválido: o conteúdo não é um JSON válido ou está corrompido.'
      );
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(
        'Formato de arquivo incompatível: o backup deve ser um objeto JSON.'
      );
    }

    if (!parsed.data || typeof parsed.data !== 'object') {
      throw new Error(
        'Estrutura de dados inválida: o bloco "data" não foi encontrado no arquivo de backup.'
      );
    }

    if (parsed.version !== 2 || parsed.app !== 'RA ERP') throw new Error('Use um arquivo Backup V2 original do RA ERP.');
    if (parsed.userId !== userId) throw new Error('Este backup não pertence à conta conectada.');
    const dataObj = parsed.data;
    if (Array.isArray(dataObj)) throw new Error('Estrutura do backup inválida.');
    const extractArray = (key: string): any[] => {
      const val = dataObj[key];
      if (!Array.isArray(val)) throw new Error('Coleção ausente ou inválida: ' + key);
      const seen = new Set<string>();
      for (const item of val) {
        if (!item || typeof item !== 'object' || Array.isArray(item) ||
            typeof item._id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(item._id) ||
            seen.has(item._id)) throw new Error('Registro inválido ou duplicado em ' + key);
        if (item.userId !== userId) throw new Error('Registro de outra conta ou sem proprietário em ' + key);
        if (key === 'site_settings' && item._id === 'public_config' && item.ownerId !== userId) throw new Error('Proprietário do site incompatível.');
        seen.add(item._id);
      }
      return val;
    };

    const clients = extractArray('clients');
    const leads = extractArray('leads');
    const quotes = extractArray('quotes');
    const serviceOrders = extractArray('serviceOrders');
    const agenda = extractArray('agenda');
    const services = extractArray('services');
    const portfolio = extractArray('portfolio');
    const site_settings = extractArray('site_settings');
    const financial_transactions = extractArray('financial_transactions');

    const counts: BackupCounts = {
      clients: clients.length,
      leads: leads.length,
      quotes: quotes.length,
      serviceOrders: serviceOrders.length,
      agenda: agenda.length,
      services: services.length,
      portfolio: portfolio.length,
      site_settings: site_settings.length,
      financial_transactions: financial_transactions.length,
      total:
        clients.length +
        leads.length +
        quotes.length +
        serviceOrders.length +
        agenda.length +
        services.length +
        portfolio.length +
        site_settings.length +
        financial_transactions.length,
    };

    return {
      version: 2,
      userId,
      app: parsed.app || 'RA ERP',
      exportedAt: parsed.exportedAt ? String(parsed.exportedAt) : 'Data não informada',
      counts,
      profile: parsed.profile || null,
      normalizedData: {
        clients,
        leads,
        quotes,
        serviceOrders,
        agenda,
        services,
        portfolio,
        site_settings,
        financial_transactions,
      },
    };
}

// IDs are compared only within the selected collection and authenticated owner.
export function compareBackupIds(items: ReadonlyArray<{ _id: string }>, existingIds: ReadonlySet<string>) {
  const existing = items.filter(item => existingIds.has(item._id)).length;
  return { existing, missing: items.length - existing, unknown: 0 };
}
