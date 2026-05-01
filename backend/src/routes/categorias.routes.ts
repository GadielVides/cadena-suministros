import { Router } from 'express';
import {
  actualizarCategoria,
  crearCategoria,
  eliminarCategoria,
  listarCategorias,
  obtenerCategoria,
} from '../controllers/categorias.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 2, 3), listarCategorias);
router.get('/:id', verificarToken, verificarRol(1, 2, 3), obtenerCategoria);
router.post('/', verificarToken, verificarRol(1), crearCategoria);
router.put('/:id', verificarToken, verificarRol(1), actualizarCategoria);
router.delete('/:id', verificarToken, verificarRol(1), eliminarCategoria);

export default router;
