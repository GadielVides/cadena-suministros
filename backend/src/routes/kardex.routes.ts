import { Router } from 'express';
import {
  crearAjusteKardex,
  listarKardex,
  listarKardexPorInventario,
} from '../controllers/kardex.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', verificarToken, verificarRol(1, 3), listarKardex);
router.get(
  '/inventario/:id_inventario',
  verificarToken,
  verificarRol(1, 3),
  listarKardexPorInventario
);
router.post('/ajuste', verificarToken, verificarRol(1, 3), crearAjusteKardex);

export default router;
