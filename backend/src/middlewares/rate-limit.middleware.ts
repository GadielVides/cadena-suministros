import rateLimit from 'express-rate-limit';

const windowMs = 15 * 60 * 1000;

export const authLimiter = rateLimit({
  windowMs,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, mensaje: 'Demasiadas solicitudes, intenta mas tarde' }
});

export const globalLimiter = rateLimit({
  windowMs,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, mensaje: 'Demasiadas solicitudes, intenta mas tarde' }
});
