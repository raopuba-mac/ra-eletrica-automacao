import rateLimit from 'express-rate-limit';

export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'RATE_LIMIT_EXCEEDED',
    message: 'O limite de requisições do assistente foi atingido temporariamente. Aguarde alguns minutos e tente novamente.',
  },
});

const publicLimitMessage = {
  error: 'RATE_LIMIT_EXCEEDED',
  message: 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.',
};

export const publicLeadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false,
  message: publicLimitMessage,
});

export const publicOsReadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false,
  message: publicLimitMessage,
});

export const publicOsSignRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false,
  message: publicLimitMessage,
});
