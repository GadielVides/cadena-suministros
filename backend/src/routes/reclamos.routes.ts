import { Router } from 'express';
import {
  actualizarEstadoReclamo,
  crearReclamo,
  listarReclamos,
  obtenerReclamo,
} from '../controllers/reclamos.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1), listarReclamos);
router.get('/:id', verificarToken, verificarRol(1, 2), obtenerReclamo);
router.post('/', verificarToken, verificarRol(1, 2), crearReclamo);
router.put('/:id/estado', verificarToken, verificarRol(1), actualizarEstadoReclamo);

export default router;
