import { Router } from 'express';
import { login, logout, me, refreshToken } from '../controllers/auth.controller';
import { verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.post('/login', login);
router.post('/refresh', refreshToken);
router.post('/logout', verificarToken, logout);
router.get('/me', verificarToken, me);

export default router;
