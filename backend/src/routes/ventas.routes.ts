import { Router } from 'express';
import {
  cancelarVenta,
  completarVenta,
  crearVenta,
  listarVentas,
  obtenerVenta,
} from '../controllers/ventas.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

/**
 * @openapi
 * /ventas:
 *   get:
 *     summary: Listar ventas
 *     tags:
 *       - Ventas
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
 *   post:
 *     summary: Crear venta
 *     tags:
 *       - Ventas
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_cliente, id_sucursal, id_bodega, direccion_entrega, detalle]
 *             properties:
 *               id_cliente:
 *                 type: integer
 *               id_sucursal:
 *                 type: integer
 *               id_bodega:
 *                 type: integer
 *               direccion_entrega:
 *                 type: string
 *               detalle:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [id_producto, cantidad, precio_unitario, costo_unitario]
 *                   properties:
 *                     id_producto:
 *                       type: integer
 *                     cantidad:
 *                       type: number
 *                     precio_unitario:
 *                       type: number
 *                     costo_unitario:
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
 * /ventas/{id}:
 *   get:
 *     summary: Obtener venta
 *     tags:
 *       - Ventas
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
 * /ventas/{id}/completar:
 *   put:
 *     summary: Completar venta
 *     tags:
 *       - Ventas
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
 * /ventas/{id}/cancelar:
 *   put:
 *     summary: Cancelar venta
 *     tags:
 *       - Ventas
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
 */

router.get('/', verificarToken, verificarRol(1, 2), listarVentas);
router.get('/:id', verificarToken, verificarRol(1, 2), obtenerVenta);
router.post('/', verificarToken, verificarRol(1, 2), crearVenta);
router.put('/:id/completar', verificarToken, verificarRol(1, 2), completarVenta);
router.put('/:id/cancelar', verificarToken, verificarRol(1, 2), cancelarVenta);

export default router;
