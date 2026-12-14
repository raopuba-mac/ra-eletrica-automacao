import { authenticateFirebaseUser } from '../middleware/authMiddleware.js';
import { getServerDb } from '../services/adminFirebase.js';
import { createFinancialRouter } from './financialCore.js';
export default createFinancialRouter(authenticateFirebaseUser, getServerDb);
