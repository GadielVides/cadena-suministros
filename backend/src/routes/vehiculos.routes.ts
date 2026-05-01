import { Router } from 'express';
import {
  actualizarVehiculo,
  crearVehiculo,
  eliminarVehiculo,
  listarVehiculos,
  obtenerVehiculo,
} from '../controllers/vehiculos.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1), listarVehiculos);
router.get('/:id', verificarToken, verificarRol(1), obtenerVehiculo);
router.post('/', verificarToken, verificarRol(1), crearVehiculo);
router.put('/:id', verificarToken, verificarRol(1), actualizarVehiculo);
router.delete('/:id', verificarToken, verificarRol(1), eliminarVehiculo);

export default router;
