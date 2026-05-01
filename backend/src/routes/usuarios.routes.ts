import { Router } from 'express';
import {
  actualizarPassword,
  actualizarUsuario,
  crearUsuario,
  eliminarUsuario,
  listarUsuarios,
  obtenerUsuario,
} from '../controllers/usuarios.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1), listarUsuarios);
router.get('/:id', verificarToken, verificarRol(1), obtenerUsuario);
router.post('/', verificarToken, verificarRol(1), crearUsuario);
router.put('/:id', verificarToken, verificarRol(1), actualizarUsuario);
router.put('/:id/password', verificarToken, verificarRol(1), actualizarPassword);
router.delete('/:id', verificarToken, verificarRol(1), eliminarUsuario);

export default router;
