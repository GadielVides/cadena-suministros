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

/**
 * @openapi
 * /entregas:
 *   get:
 *     summary: Listar entregas
 *     tags:
 *       - Entregas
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
 *     summary: Crear entrega
 *     tags:
 *       - Entregas
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_logistica, fecha_salida]
 *             properties:
 *               id_logistica:
 *                 type: integer
 *               fecha_salida:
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
 * /entregas/{id}:
 *   get:
 *     summary: Obtener entrega
 *     tags:
 *       - Entregas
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
 *     summary: Actualizar entrega
 *     tags:
 *       - Entregas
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
 *               fecha_salida:
 *                 type: string
 *                 format: date-time
 *               fecha_entrega:
 *                 type: string
 *                 format: date-time
 *               estado:
 *                 type: string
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
 *   delete:
 *     summary: Desactivar entrega
 *     tags:
 *       - Entregas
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
