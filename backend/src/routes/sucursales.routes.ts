import { Router } from 'express';
import {
  actualizarSucursal,
  crearSucursal,
  eliminarSucursal,
  listarSucursales,
  obtenerSucursal,
} from '../controllers/sucursales.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

/**
 * @openapi
 * /sucursales:
 *   get:
 *     summary: Listar sucursales
 *     tags:
 *       - Sucursales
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
 *     summary: Crear sucursal
 *     tags:
 *       - Sucursales
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre]
 *             properties:
 *               nombre:
 *                 type: string
 *               direccion:
 *                 type: string
 *               telefono:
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
 * /sucursales/{id}:
 *   get:
 *     summary: Obtener sucursal
 *     tags:
 *       - Sucursales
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
 *     summary: Actualizar sucursal
 *     tags:
 *       - Sucursales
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
 *             required: [nombre]
 *             properties:
 *               nombre:
 *                 type: string
 *               direccion:
 *                 type: string
 *               telefono:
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
 *     summary: Desactivar sucursal
 *     tags:
 *       - Sucursales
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

router.get('/', verificarToken, verificarRol(1), listarSucursales);
router.get('/:id', verificarToken, verificarRol(1), obtenerSucursal);
router.post('/', verificarToken, verificarRol(1), crearSucursal);
router.put('/:id', verificarToken, verificarRol(1), actualizarSucursal);
router.delete('/:id', verificarToken, verificarRol(1), eliminarSucursal);

export default router;
