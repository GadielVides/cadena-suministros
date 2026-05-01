import { Router } from 'express';
import {
  actualizarProveedor,
  crearProveedor,
  eliminarProveedor,
  listarProveedores,
  obtenerProveedor,
} from '../controllers/proveedores.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 3), listarProveedores);
router.get('/:id', verificarToken, verificarRol(1, 3), obtenerProveedor);
router.post('/', verificarToken, verificarRol(1, 3), crearProveedor);
router.put('/:id', verificarToken, verificarRol(1, 3), actualizarProveedor);
router.delete('/:id', verificarToken, verificarRol(1), eliminarProveedor);

export default router;
