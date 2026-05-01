import { Router } from 'express';
import {
  actualizarGPS,
  listarTrackingGPS,
  obtenerTrackingGPS,
} from '../controllers/tracking-gps.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.put('/', verificarToken, verificarRol(4), actualizarGPS);
router.get('/', verificarToken, verificarRol(1), listarTrackingGPS);
router.get('/:id_usuario', verificarToken, verificarRol(1), obtenerTrackingGPS);

export default router;
