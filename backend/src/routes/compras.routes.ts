import { Router } from 'express';
import {
  cancelarCompra,
  crearCatalogoGastoImportacion,
  crearCompra,
  actualizarCompra,
  listarCompras,
  listarCatalogoGastosImportacion,
  obtenerCompra,
  recibirCompra,
} from '../controllers/compras.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

/**
 * @openapi
 * /compras:
 *   get:
 *     summary: Listar compras
 *     tags:
 *       - Compras
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Ok'
 *       '401':
 *         $ref: '#/components/responses/Unauthorized'
 *       '500':
 *         $ref: '#/components/responses/ServerError'
 *   post:
 *     summary: Crear compra con detalle
 *     tags:
 *       - Compras
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_proveedor, id_bodega, detalle]
 *             properties:
 *               id_proveedor:
 *                 type: integer
 *               id_bodega:
 *                 type: integer
 *               fecha:
 *                 type: string
 *                 format: date-time
 *               detalle:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [id_producto, cantidad, precio_unitario]
 *                   properties:
 *                     id_producto:
 *                       type: integer
 *                     cantidad:
 *                       type: number
 *                     precio_unitario:
 *                       type: number
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Ok'
 *       '400':
 *         $ref: '#/components/responses/BadRequest'
 *       '401':
 *         $ref: '#/components/responses/Unauthorized'
 *       '500':
 *         $ref: '#/components/responses/ServerError'
 * /compras/{id}:
 *   get:
 *     summary: Obtener compra con detalle
 *     tags:
 *       - Compras
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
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
 * /compras/{id}/recibir:
 *   put:
 *     summary: Marcar compra como recibida
 *     tags:
 *       - Compras
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_bodega]
 *             properties:
 *               id_bodega:
 *                 type: integer
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Ok'
 *       '400':
 *         $ref: '#/components/responses/BadRequest'
 *       '401':
 *         $ref: '#/components/responses/Unauthorized'
 *       '500':
 *         $ref: '#/components/responses/ServerError'
 * /compras/{id}/cancelar:
 *   put:
 *     summary: Cancelar compra pendiente
 *     tags:
 *       - Compras
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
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
 */

router.get('/', verificarToken, verificarRol(1, 3), listarCompras);
router.get('/gastos-importacion/catalogo', verificarToken, verificarRol(1, 3), listarCatalogoGastosImportacion);
router.post('/gastos-importacion/catalogo', verificarToken, verificarRol(1, 3), crearCatalogoGastoImportacion);
router.get('/:id', verificarToken, verificarRol(1, 3), obtenerCompra);
router.post('/', verificarToken, verificarRol(1, 3), crearCompra);
router.put('/:id', verificarToken, verificarRol(1, 3), actualizarCompra);
router.put('/:id/recibir', verificarToken, verificarRol(1, 3), recibirCompra);
router.put('/:id/cancelar', verificarToken, verificarRol(1), cancelarCompra);

export default router;
