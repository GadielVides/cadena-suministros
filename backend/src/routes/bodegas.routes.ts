import { Router } from 'express';
import {
  actualizarBodega,
  crearBodega,
  eliminarBodega,
  listarBodegas,
  obtenerBodega,
} from '../controllers/bodegas.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 3), listarBodegas);
router.get('/:id', verificarToken, verificarRol(1, 3), obtenerBodega);
router.post('/', verificarToken, verificarRol(1), crearBodega);
router.put('/:id', verificarToken, verificarRol(1), actualizarBodega);
router.delete('/:id', verificarToken, verificarRol(1), eliminarBodega);

export default router;
