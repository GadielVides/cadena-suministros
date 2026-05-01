import { Router } from 'express';
import {
  actualizarProducto,
  crearProducto,
  eliminarProducto,
  listarProductos,
  obtenerProducto,
} from '../controllers/productos.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 2, 3), listarProductos);
router.get('/:id', verificarToken, verificarRol(1, 2, 3), obtenerProducto);
router.post('/', verificarToken, verificarRol(1, 3), crearProducto);
router.put('/:id', verificarToken, verificarRol(1, 3), actualizarProducto);
router.delete('/:id', verificarToken, verificarRol(1), eliminarProducto);

export default router;
