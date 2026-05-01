import { Router } from 'express';
import {
  cancelarCompra,
  crearCompra,
  listarCompras,
  obtenerCompra,
  recibirCompra,
} from '../controllers/compras.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 3), listarCompras);
router.get('/:id', verificarToken, verificarRol(1, 3), obtenerCompra);
router.post('/', verificarToken, verificarRol(1, 3), crearCompra);
router.put('/:id/recibir', verificarToken, verificarRol(1, 3), recibirCompra);
router.put('/:id/cancelar', verificarToken, verificarRol(1), cancelarCompra);

export default router;
