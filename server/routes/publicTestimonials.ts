import { authenticateFirebaseUser } from '../middleware/authMiddleware.js';
import { getServerDb } from '../services/adminFirebase.js';
import { createTestimonialsRouter } from './testimonialsCore.js';

export default createTestimonialsRouter(authenticateFirebaseUser, getServerDb);
