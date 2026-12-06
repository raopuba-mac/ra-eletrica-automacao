import { supabasePrivateStorage } from './supabasePrivateStorage';

export function isPrivateMedia(value: string): boolean {
  return /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/authenticated\//.test(value);
}

export function isVideoMedia(value: string): boolean {
  return /^data:video\//i.test(value) || /\.(mp4|mov|webm)(\?|#|$)/i.test(value);
}

export async function resolveOwnerMedia(value: string): Promise<string> {
  return isPrivateMedia(value) ? supabasePrivateStorage.resolveForOwner(value) : value;
}
