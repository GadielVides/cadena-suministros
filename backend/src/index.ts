process.env.TZ = 'America/El_Salvador';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import pool from './db/pool';
import authRoutes from './routes/auth.routes';
import rolesRoutes from './routes/roles.routes';
import sucursalesRoutes from './routes/sucursales.routes';
import vehiculosRoutes from './routes/vehiculos.routes';
import usuariosRoutes from './routes/usuarios.routes';
import categoriasRoutes from './routes/categorias.routes';
import productosRoutes from './routes/productos.routes';
import bodegasRoutes from './routes/bodegas.routes';
import inventarioRoutes from './routes/inventario.routes';
import kardexRoutes from './routes/kardex.routes';
import proveedoresRoutes from './routes/proveedores.routes';
import comprasRoutes from './routes/compras.routes';
import clientesRoutes from './routes/clientes.routes';
import ventasRoutes from './routes/ventas.routes';
import pedidosRoutes from './routes/pedidos.routes';
import logisticaRoutes from './routes/logistica.routes';
import entregasRoutes from './routes/entregas.routes';
import trackingRoutes from './routes/tracking.routes';
import trackingGpsRoutes from './routes/tracking-gps.routes';
import reclamosRoutes from './routes/reclamos.routes';
import { errorHandler } from './middlewares/error.middleware';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './docs/swagger';
import { globalLimiter, strictLimiter } from './middlewares/rate-limit.middleware';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const apiPrefix = '/api/v1';

// Middlewares
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);
app.use(helmet());
app.use(express.json());
app.use(globalLimiter);

const strictWriteMethods = new Set(['POST', 'PUT', 'DELETE']);
const strictWriteLimiter = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!strictWriteMethods.has(req.method)) {
    return next();
  }
  return strictLimiter(req, res, next);
};

// Ruta de salud
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, data: { status: 'ok', db: 'conectada' } });
  } catch (error) {
    console.error('DB Error:', error); // ← agrega esta línea
    res.status(500).json({ ok: false, mensaje: 'Error al conectar con la BD' });
  }
});

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api/docs.json', (req, res) => {
  res.json(swaggerSpec);
});

// Rutas API
app.use(`${apiPrefix}/auth`, authRoutes);
app.use(`${apiPrefix}/roles`, strictWriteLimiter);
app.use(`${apiPrefix}/roles`, rolesRoutes);
app.use(`${apiPrefix}/sucursales`, sucursalesRoutes);
app.use(`${apiPrefix}/vehiculos`, vehiculosRoutes);
app.use(`${apiPrefix}/usuarios`, strictWriteLimiter);
app.use(`${apiPrefix}/usuarios`, usuariosRoutes);
app.use(`${apiPrefix}/categorias`, categoriasRoutes);
app.use(`${apiPrefix}/productos`, productosRoutes);
app.use(`${apiPrefix}/bodegas`, bodegasRoutes);
app.use(`${apiPrefix}/inventario`, inventarioRoutes);
app.use(`${apiPrefix}/kardex`, kardexRoutes);
app.use(`${apiPrefix}/proveedores`, proveedoresRoutes);
app.use(`${apiPrefix}/compras`, strictWriteLimiter);
app.use(`${apiPrefix}/compras`, comprasRoutes);
app.use(`${apiPrefix}/clientes`, clientesRoutes);
app.use(`${apiPrefix}/ventas`, strictWriteLimiter);
app.use(`${apiPrefix}/ventas`, ventasRoutes);
app.use(`${apiPrefix}/pedidos`, pedidosRoutes);
app.use(`${apiPrefix}/logistica`, logisticaRoutes);
app.use(`${apiPrefix}/entregas`, entregasRoutes);
app.use(`${apiPrefix}/tracking`, trackingRoutes);
app.use(`${apiPrefix}/tracking-gps`, trackingGpsRoutes);
app.use(`${apiPrefix}/reclamos`, reclamosRoutes);

// Middleware global de errores
app.use(errorHandler);

// Iniciar servidor
app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`🚀 Servidor corriendo en http://0.0.0.0:${PORT}`);
});
