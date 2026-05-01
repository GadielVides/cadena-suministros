import { Router } from 'express';
import {
  actualizarSucursal,
  crearSucursal,
  eliminarSucursal,
  listarSucursales,
  obtenerSucursal,
} from '../controllers/sucursales.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1), listarSucursales);
router.get('/:id', verificarToken, verificarRol(1), obtenerSucursal);
router.post('/', verificarToken, verificarRol(1), crearSucursal);
router.put('/:id', verificarToken, verificarRol(1), actualizarSucursal);
router.delete('/:id', verificarToken, verificarRol(1), eliminarSucursal);

export default router;
