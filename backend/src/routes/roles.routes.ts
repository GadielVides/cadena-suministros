import { Router } from 'express';
import {
  actualizarRol,
  crearRol,
  eliminarRol,
  listarRoles,
  obtenerRol,
} from '../controllers/roles.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1), listarRoles);
router.get('/:id', verificarToken, verificarRol(1), obtenerRol);
router.post('/', verificarToken, verificarRol(1), crearRol);
router.put('/:id', verificarToken, verificarRol(1), actualizarRol);
router.delete('/:id', verificarToken, verificarRol(1), eliminarRol);

export default router;
