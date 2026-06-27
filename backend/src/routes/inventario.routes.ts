import { Router } from 'express';
import {
  actualizarInventario,
  crearInventario,
  listarInventario,
  listarInventarioPorBodega,
  listarInventarioPorProducto,
  listarStockBajo,
  obtenerInventario,
} from '../controllers/inventario.controller';
import { verificarRol, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

/**
 * @openapi
 * /inventario:
 *   get:
 *     summary: Listar inventario
 *     tags:
 *       - Inventario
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
 *     summary: Crear registro de inventario
 *     tags:
 *       - Inventario
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_bodega, id_producto]
 *             properties:
 *               id_bodega:
 *                 type: integer
 *               id_producto:
 *                 type: integer
 *               cantidad:
 *                 type: number
 *               stock_minimo:
 *                 type: number
 *               stock_maximo:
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
 * /inventario/{id}:
 *   get:
 *     summary: Obtener registro de inventario
 *     tags:
 *       - Inventario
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
 *     summary: Actualizar stock minimo y maximo
 *     tags:
 *       - Inventario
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
 *             required: [stock_minimo, stock_maximo]
 *             properties:
 *               stock_minimo:
 *                 type: number
 *               stock_maximo:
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
 * /inventario/bodega/{id_bodega}:
 *   get:
 *     summary: Inventario de una bodega
 *     tags:
 *       - Inventario
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id_bodega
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
 * /inventario/stock-bajo:
 *   get:
 *     summary: Productos con stock bajo
 *     tags:
 *       - Inventario
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Ok'
 *       '401':
 *         $ref: '#/components/responses/Unauthorized'
 *       '500':
 *         $ref: '#/components/responses/ServerError'
 */

router.get('/', verificarToken, verificarRol(1, 2, 3), listarInventario);
router.get(
  '/bodega/:id_bodega',
  verificarToken,
  verificarRol(1, 2, 3),
  listarInventarioPorBodega
);
router.get(
  '/producto/:id_producto',
  verificarToken,
  verificarRol(1, 2, 3),
  listarInventarioPorProducto
);
router.get(
  '/stock-bajo',
  verificarToken,
  verificarRol(1, 2, 3),
  listarStockBajo
);
router.get('/:id', verificarToken, verificarRol(1, 2, 3), obtenerInventario);
router.post('/', verificarToken, verificarRol(1, 2, 3), crearInventario);
router.put('/:id', verificarToken, verificarRol(1, 2, 3), actualizarInventario);

export default router;
