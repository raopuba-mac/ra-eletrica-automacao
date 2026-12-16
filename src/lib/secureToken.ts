/**
 * Creates a high-entropy share token with the browser cryptographic RNG.
 * Fails closed if Web Crypto is unavailable.
 */
export function createSecureShareToken(): string {
  if (typeof globalThis.crypto === 'undefined' || typeof globalThis.crypto.getRandomValues !== 'function') {
    throw new Error('Não foi possível gerar um token seguro neste navegador. Atualize o navegador e tente novamente.');
  }

  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
