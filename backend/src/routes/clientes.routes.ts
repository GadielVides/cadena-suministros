import { Router } from 'express';
import {
  actualizarCliente,
  crearCliente,
  eliminarCliente,
  listarClientes,
  obtenerCliente,
} from '../controllers/clientes.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 2), listarClientes);
router.get('/:id', verificarToken, verificarRol(1, 2), obtenerCliente);
router.post('/', verificarToken, verificarRol(1, 2), crearCliente);
router.put('/:id', verificarToken, verificarRol(1, 2), actualizarCliente);
router.delete('/:id', verificarToken, verificarRol(1), eliminarCliente);

export default router;
