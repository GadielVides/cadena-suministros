import { Router } from 'express';
import {
  actualizarGPS,
  listarTrackingGPS,
  obtenerTrackingGPS,
} from '../controllers/tracking-gps.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

/**
 * @openapi
 * /tracking-gps:
 *   get:
 *     summary: Listar registros GPS
 *     tags:
 *       - TrackingGPS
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
 *     summary: Crear registro GPS
 *     tags:
 *       - TrackingGPS
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_entrega, latitud, longitud]
 *             properties:
 *               id_entrega:
 *                 type: integer
 *               latitud:
 *                 type: number
 *               longitud:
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
 * /tracking-gps/{id}:
 *   get:
 *     summary: Obtener registro GPS
 *     tags:
 *       - TrackingGPS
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
 *     summary: Actualizar registro GPS
 *     tags:
 *       - TrackingGPS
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
 *               latitud:
 *                 type: number
 *               longitud:
 *                 type: number
 *               fecha:
 *                 type: string
 *                 format: date-time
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
 *     summary: Desactivar registro GPS
 *     tags:
 *       - TrackingGPS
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

router.put('/', verificarToken, verificarRol(4), actualizarGPS);
router.get('/', verificarToken, verificarRol(1), listarTrackingGPS);
router.get('/:id_usuario', verificarToken, verificarRol(1), obtenerTrackingGPS);

export default router;
