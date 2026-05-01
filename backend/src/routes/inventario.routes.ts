import { Router } from 'express';
import {
  actualizarInventario,
  crearInventario,
  listarInventario,
  listarInventarioPorBodega,
  listarStockBajo,
  obtenerInventario,
} from '../controllers/inventario.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 3), listarInventario);
router.get(
  '/bodega/:id_bodega',
  verificarToken,
  verificarRol(1, 3),
  listarInventarioPorBodega
);
router.get(
  '/stock-bajo',
  verificarToken,
  verificarRol(1, 3),
  listarStockBajo
);
router.get('/:id', verificarToken, verificarRol(1, 3), obtenerInventario);
router.post('/', verificarToken, verificarRol(1, 3), crearInventario);
router.put('/:id', verificarToken, verificarRol(1, 3), actualizarInventario);

export default router;
