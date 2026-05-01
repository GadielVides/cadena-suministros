import { Router } from 'express';
import {
  actualizarEstadoLogistica,
  crearLogistica,
  listarLogistica,
  listarLogisticaPorRepartidor,
  obtenerLogistica,
} from '../controllers/logistica.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1), listarLogistica);
router.get('/:id', verificarToken, verificarRol(1, 4), obtenerLogistica);
router.post('/', verificarToken, verificarRol(1), crearLogistica);
router.put('/:id/estado', verificarToken, verificarRol(1, 4), actualizarEstadoLogistica);
router.get(
  '/repartidor/:id_usuario',
  verificarToken,
  verificarRol(4),
  listarLogisticaPorRepartidor
);

export default router;
