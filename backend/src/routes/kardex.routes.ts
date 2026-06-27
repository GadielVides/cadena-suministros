import { Router } from 'express';
import {
  crearAjusteKardex,
  listarKardex,
  listarKardexPorInventario,
} from '../controllers/kardex.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

/**
 * @openapi
 * /kardex:
 *   get:
 *     summary: Listar movimientos kardex
 *     tags:
 *       - Kardex
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: pagina
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limite
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Ok'
 *       '401':
 *         $ref: '#/components/responses/Unauthorized'
 *       '500':
 *         $ref: '#/components/responses/ServerError'
 * /kardex/inventario/{id_inventario}:
 *   get:
 *     summary: Historial de kardex por inventario
 *     tags:
 *       - Kardex
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id_inventario
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Ok'
 *       '400':
 *         $ref: '#/components/responses/BadRequest'
 *       '401':
 *         $ref: '#/components/responses/Unauthorized'
 *       '500':
 *         $ref: '#/components/responses/ServerError'
 * /kardex/ajuste:
 *   post:
 *     summary: Ajuste manual de stock
 *     tags:
 *       - Kardex
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_inventario, cantidad]
 *             properties:
 *               id_inventario:
 *                 type: integer
 *               cantidad:
 *                 type: number
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Ok'
 *       '400':
 *         $ref: '#/components/responses/BadRequest'
 *       '401':
 *         $ref: '#/components/responses/Unauthorized'
 *       '500':
 *         $ref: '#/components/responses/ServerError'
 */

router.get('/', verificarToken, verificarRol(1, 2, 3), listarKardex);
router.get(
  '/inventario/:id_inventario',
  verificarToken,
  verificarRol(1, 2, 3),
  listarKardexPorInventario
);
router.post('/ajuste', verificarToken, verificarRol(1, 2, 3), crearAjusteKardex);

export default router;
