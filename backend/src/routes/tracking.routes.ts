import { Router } from 'express';
import { crearTracking, listarTrackingPorPedido } from '../controllers/tracking.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get(
  '/pedido/:id_pedido',
  verificarToken,
  verificarRol(1, 2, 4),
  listarTrackingPorPedido
);
router.post('/', verificarToken, verificarRol(1, 4), crearTracking);

export default router;
