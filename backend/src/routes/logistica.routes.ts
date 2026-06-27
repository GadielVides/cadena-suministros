import { Router } from 'express';
import {
  actualizarEstadoLogistica,
  actualizarLogistica,
  crearLogistica,
  listarLogistica,
  listarLogisticaPorRepartidor,
  obtenerLogistica,
} from '../controllers/logistica.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

/**
 * @openapi
 * /logistica:
 *   get:
 *     summary: Listar planificaciones logisticas
 *     tags:
 *       - Logistica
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
 *     summary: Crear planificacion logistica
 *     tags:
 *       - Logistica
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_pedido, id_vehiculo, id_usuario, fecha_programada]
 *             properties:
 *               id_pedido:
 *                 type: integer
 *               id_vehiculo:
 *                 type: integer
 *               id_usuario:
 *                 type: integer
 *               fecha_programada:
 *                 type: string
 *                 format: date-time
 *               observaciones:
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
 * /logistica/{id}:
 *   get:
 *     summary: Obtener planificacion logistica
 *     tags:
 *       - Logistica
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
 *     summary: Actualizar planificacion logistica
 *     tags:
 *       - Logistica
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
 *               id_vehiculo:
 *                 type: integer
 *               id_usuario:
 *                 type: integer
 *               fecha_programada:
 *                 type: string
 *                 format: date-time
 *               observaciones:
 *                 type: string
 *               estado:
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
 *     summary: Desactivar planificacion logistica
 *     tags:
 *       - Logistica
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
  '/repartidor/:id_usuario',
  verificarToken,
  verificarRol(4),
  listarLogisticaPorRepartidor
);
router.get('/', verificarToken, verificarRol(1, 3), listarLogistica);
router.get('/:id', verificarToken, verificarRol(1, 3, 4), obtenerLogistica);
router.post('/', verificarToken, verificarRol(1, 3), crearLogistica);
router.put('/:id/estado', verificarToken, verificarRol(1, 3, 4), actualizarEstadoLogistica);
router.put('/:id', verificarToken, verificarRol(1, 3), actualizarLogistica);

export default router;
