import { getServerAuth } from '../services/adminFirebase.js';
import { createFirebaseAuthenticator } from './authCore.js';
export type { AuthenticatedRequest } from './authCore.js';
export const authenticateFirebaseUser = createFirebaseAuthenticator(token => getServerAuth().verifyIdToken(token));
