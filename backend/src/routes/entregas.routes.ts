import { Router } from 'express';
import {
  completarEntrega,
  guardarCoordenadasEntrega,
  iniciarEntrega,
  obtenerEntrega,
  subirFotosEntrega,
} from '../controllers/entregas.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/:id', verificarToken, verificarRol(1, 4), obtenerEntrega);
router.put('/:id/iniciar', verificarToken, verificarRol(4), iniciarEntrega);
router.put('/:id/completar', verificarToken, verificarRol(4), completarEntrega);
router.post('/:id/fotos', verificarToken, verificarRol(4), subirFotosEntrega);
router.post(
  '/:id/coordenadas',
  verificarToken,
  verificarRol(4),
  guardarCoordenadasEntrega
);

export default router;
