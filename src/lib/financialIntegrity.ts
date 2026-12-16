// Financial calendar dates are stored as UTC midnight, not local instants.
export function todayFinancialIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find(p => p.type === type)?.value || '';
  return get('year') + '-' + get('month') + '-' + get('day');
}
export function financialDayMs(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Informe uma data válida.');
  const ms = Date.parse(value + 'T00:00:00.000Z');
  if (!Number.isFinite(ms) || ms <= 0 || new Date(ms).toISOString().slice(0, 10) !== value) throw new Error('Informe uma data válida.');
  return ms;
}
export function isFinancialDay(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0 && value <= 8640000000000000 && value % 86400000 === 0;
}
export function validFinancialAmount(value: number): boolean {
  if (!Number.isFinite(value) || value < 0.01 || value > 1000000000) return false;
  return Math.abs(value * 100 - Math.round(value * 100)) < 0.0001;
}
export function parseFinancialAmount(value: string): number {
  const text = value.trim();
  let normalized = text;
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(text)) normalized = text.replace(/\./g, '').replace(',', '.');
  else if (/^\d+(,\d{1,2})?$/.test(text)) normalized = text.replace(',', '.');
  else if (!/^\d+(\.\d{1,2})?$/.test(text)) return NaN;
  const amount = Number(normalized);
  return validFinancialAmount(amount) ? Math.round(amount * 100) / 100 : NaN;
}
export function isFinancialPaymentMethod(value: unknown): value is 'pix' | 'cash' | 'card' | 'transfer' | 'other' {
  return typeof value === 'string' && ['pix', 'cash', 'card', 'transfer', 'other'].includes(value);
}
