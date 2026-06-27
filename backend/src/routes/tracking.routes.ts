import { Router } from 'express';
import { crearTracking, listarTrackingPorPedido, actualizarTracking, listarPedidosConTracking, eliminarTrackingPorPedido } from '../controllers/tracking.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

/**
 * @openapi
 * /tracking:
 *   get:
 *     summary: Listar tracking
 *     tags:
 *       - Tracking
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
 *     summary: Crear tracking
 *     tags:
 *       - Tracking
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_entrega, estado]
 *             properties:
 *               id_entrega:
 *                 type: integer
 *               estado:
 *                 type: string
 *               descripcion:
 *                 type: string
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Ok'
 *       '400':
 *         $ref: '#/components/responses/BadRequest'
 *       '401':
 *         $ref: '#/components/responses/Unauthorized'
 *       '500':
 *         $ref: '#/components/responses/ServerError'
 * /tracking/{id}:
 *   get:
 *     summary: Obtener tracking
 *     tags:
 *       - Tracking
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
 *   put:
 *     summary: Actualizar tracking
 *     tags:
 *       - Tracking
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
 *             properties:
 *               estado:
 *                 type: string
 *               descripcion:
 *                 type: string
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Ok'
 *       '400':
 *         $ref: '#/components/responses/BadRequest'
 *       '401':
 *         $ref: '#/components/responses/Unauthorized'
 *       '500':
 *         $ref: '#/components/responses/ServerError'
 *   delete:
 *     summary: Desactivar tracking
 *     tags:
 *       - Tracking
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

router.get(
  '/pedido/:id_pedido',
  verificarToken,
  verificarRol(1, 2, 4),
  listarTrackingPorPedido
);
router.get('/', verificarToken, verificarRol(1, 2, 4), listarPedidosConTracking);
router.post('/', verificarToken, verificarRol(1, 4), crearTracking);
router.put('/:id', verificarToken, verificarRol(1, 4), actualizarTracking);
router.delete('/pedido/:id_pedido', verificarToken, verificarRol(1, 4), eliminarTrackingPorPedido);

export default router;
