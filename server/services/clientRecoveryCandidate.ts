// Unwired candidate for isolated recovery tests. Not an API and not used by the live app.
export type ClientRecoveryRecord = {
  userId: string; name: string; createdAt: number; updatedAt: number;
  phone?: string; email?: string; address?: string; notes?: string;
};
export type CreateOnlyResult = 'created' | 'existing' | 'conflict';
export interface ClientRecoveryStore {
  // Must atomically test existence and create, never set/merge/update.
  // 'existing' means same owner; 'conflict' must reveal no document data.
  createIfAbsent(id: string, data: ClientRecoveryRecord): Promise<CreateOnlyResult>;
}
const idPattern = /^[A-Za-z0-9_-]{1,128}$/;
const optionalLimits = { phone: 50, email: 150, address: 255, notes: 1000 } as const;

export function prepareClientRecovery(uid: string, item: unknown): { id: string; data: ClientRecoveryRecord } {
  if (!uid || uid.length > 128 || !item || typeof item !== 'object' || Array.isArray(item)) throw new Error('INVALID_RECORD');
  const x = item as Record<string, unknown>;
  if (typeof x._id !== 'string' || !idPattern.test(x._id) || x.userId !== uid) throw new Error('INVALID_OWNER_OR_ID');
  if (typeof x.name !== 'string' || !x.name.trim() || x.name.length > 150) throw new Error('INVALID_NAME');
  const timestamp = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
  if (!timestamp(x.createdAt) || !timestamp(x.updatedAt) || x.updatedAt < x.createdAt) throw new Error('INVALID_TIMESTAMPS');
  const permitted = new Set(['_id', 'userId', 'name', 'createdAt', 'updatedAt', ...Object.keys(optionalLimits)]);
  if (Object.keys(x).some(k => !permitted.has(k))) throw new Error('UNSUPPORTED_FIELD');
  const data: ClientRecoveryRecord = { userId: uid, name: x.name, createdAt: x.createdAt, updatedAt: x.updatedAt };
  for (const key of Object.keys(optionalLimits) as Array<keyof typeof optionalLimits>) {
    const value = x[key];
    if (value === undefined) continue;
    if (typeof value !== 'string' || value.length > optionalLimits[key]) throw new Error('INVALID_OPTIONAL_FIELD');
    data[key] = value;
  }
  return { id: x._id, data };
}

// Only for explicitly approved, prevalidated synthetic recovery; never wired to live DB.
export async function recoverClientCreateOnly(store: ClientRecoveryStore, uid: string, item: unknown): Promise<CreateOnlyResult> {
  const { id, data } = prepareClientRecovery(uid, item);
  return store.createIfAbsent(id, data);
}
