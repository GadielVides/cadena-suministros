import { Router } from 'express';
import {
  actualizarEstadoPedido,
  listarPedidos,
  obtenerPedido,
} from '../controllers/pedidos.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 2), listarPedidos);
router.get('/:id', verificarToken, verificarRol(1, 2, 4), obtenerPedido);
router.put('/:id/estado', verificarToken, verificarRol(1), actualizarEstadoPedido);

export default router;
