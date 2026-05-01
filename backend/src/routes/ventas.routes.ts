import { Router } from 'express';
import {
  cancelarVenta,
  completarVenta,
  crearVenta,
  listarVentas,
  obtenerVenta,
} from '../controllers/ventas.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 2), listarVentas);
router.get('/:id', verificarToken, verificarRol(1, 2), obtenerVenta);
router.post('/', verificarToken, verificarRol(1, 2), crearVenta);
router.put('/:id/completar', verificarToken, verificarRol(1, 2), completarVenta);
router.put('/:id/cancelar', verificarToken, verificarRol(1), cancelarVenta);

export default router;
