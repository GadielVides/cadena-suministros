import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';
import pool from '../db/pool';
import { codigoUsuario } from '../utils/nomenclatura';

interface UsuarioRow {
  id_usuario: number;
  id_rol: number;
  id_sucursal: number | null;
  nombre: string;
  apellido?: string | null;
  email: string;
  password: string;
  activo: boolean;
  sucursal_nombre?: string | null;
}

interface TokenPayload extends JwtPayload {
  id_usuario: number;
  id_rol: number;
  id_sucursal: number | null;
  tipo: 'access' | 'refresh';
}

const revokedRefreshTokens = new Set<string>();

const isTokenPayload = (payload: unknown): payload is TokenPayload => {
  if (!payload || typeof payload !== 'object') {
    return false;
  }

  const record = payload as Record<string, unknown>;

  return (
    typeof record.id_usuario === 'number' &&
    typeof record.id_rol === 'number' &&
    (typeof record.id_sucursal === 'number' || record.id_sucursal === null) &&
    (record.tipo === 'access' || record.tipo === 'refresh')
  );
};

const getJwtSecret = (): string | null => {
  return process.env.JWT_SECRET || null;
};

const getAccessTokenExpires = (idRol: number): SignOptions['expiresIn'] => {
  if (idRol === 4) {
    return (process.env.JWT_REPARTIDOR_EXPIRES_IN || '30d') as SignOptions['expiresIn'];
  }

  return (process.env.JWT_EXPIRES_IN || '15m') as SignOptions['expiresIn'];
};

const getRefreshTokenExpires = (idRol?: number): SignOptions['expiresIn'] => {
  if (idRol === 4) {
    return (process.env.JWT_REPARTIDOR_REFRESH_EXPIRES_IN || '30d') as SignOptions['expiresIn'];
  }
  return (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as SignOptions['expiresIn'];
};

const signAccessToken = (payload: Omit<TokenPayload, 'tipo'>): string => {
  const secret = getJwtSecret();

  if (!secret) {
    throw new Error('JWT_SECRET no configurado');
  }

  return jwt.sign(
    { ...payload, tipo: 'access' },
    secret,
    { expiresIn: getAccessTokenExpires(payload.id_rol) }
  );
};

const signRefreshToken = (payload: Omit<TokenPayload, 'tipo'>): string => {
  const secret = getJwtSecret();

  if (!secret) {
    throw new Error('JWT_SECRET no configurado');
  }

  return jwt.sign(
    { ...payload, tipo: 'refresh' },
    secret,
    { expiresIn: getRefreshTokenExpires(payload.id_rol) }
  );
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      res.status(400).json({ ok: false, mensaje: 'Email y password requeridos' });
      return;
    }

    const { rows } = await pool.query<UsuarioRow>(
      `
      SELECT u.id_usuario, u.id_rol, u.id_sucursal, u.nombre, u.apellido, u.email, u.password, u.activo,
             s.nombre AS sucursal_nombre
      FROM usuarios u
      LEFT JOIN sucursales s ON s.id_sucursal = u.id_sucursal
      WHERE u.email = $1
      LIMIT 1
      `,
      [email]
    );

    if (rows.length === 0) {
      res.status(401).json({ ok: false, mensaje: 'Credenciales invalidas' });
      return;
    }

    const usuario = rows[0];

    if (!usuario.activo) {
      res.status(403).json({ ok: false, mensaje: 'Usuario inactivo' });
      return;
    }

    const passwordOk = await bcrypt.compare(password, usuario.password);

    if (!passwordOk) {
      res.status(401).json({ ok: false, mensaje: 'Credenciales invalidas' });
      return;
    }

    const payload = {
      id_usuario: usuario.id_usuario,
      id_rol: usuario.id_rol,
      id_sucursal: usuario.id_sucursal,
    };

    const token = signAccessToken(payload);
    const refresh_token = signRefreshToken(payload);

    res.json({
      ok: true,
      data: {
        token,
        refresh_token,
        usuario: {
          id_usuario: usuario.id_usuario,
          codigo: codigoUsuario(usuario.id_usuario),
          id_rol: usuario.id_rol,
          id_sucursal: usuario.id_sucursal,
          nombre: usuario.nombre,
          apellido: usuario.apellido ?? null,
          email: usuario.email,
          sucursal_nombre: usuario.sucursal_nombre ?? null,
        },
      },
    });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error interno del servidor';
    res.status(500).json({ ok: false, mensaje });
  }
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nombre, apellido, email, password, id_rol } = req.body as {
      nombre?: string;
      apellido?: string;
      email?: string;
      password?: string;
      id_rol?: number;
    };

    if (!nombre || !apellido || !email || !password) {
      res.status(400).json({ ok: false, mensaje: 'Datos requeridos incompletos' });
      return;
    }

    const existe = await pool.query<{ existe: number }>(
      'SELECT 1 AS existe FROM usuarios WHERE email = $1 LIMIT 1',
      [email]
    );

    if (existe.rows.length > 0) {
      res.status(409).json({ ok: false, mensaje: 'Email ya registrado' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const rolAsignado = id_rol ?? 2;

    const seqResult = await pool.query<{ nextval: string }>("SELECT nextval('usuarios_id_usuario_seq') AS nextval");
    const nextId = Number(seqResult.rows[0].nextval);
    const codigo = `USR-${String(nextId).padStart(5, '0')}`;

    const { rows } = await pool.query<UsuarioRow>(
      `
      INSERT INTO usuarios (id_usuario, codigo, nombre, apellido, email, password, id_rol, id_sucursal, id_vehiculo, activo)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, NULL, true)
      RETURNING id_usuario, id_rol, id_sucursal, nombre, apellido, email, password, activo
      `,
      [nextId, codigo, nombre, apellido, email, passwordHash, rolAsignado]
    );

    const usuario = rows[0];

    const payload = {
      id_usuario: usuario.id_usuario,
      id_rol: usuario.id_rol,
      id_sucursal: usuario.id_sucursal,
    };

    const token = signAccessToken(payload);
    const refresh_token = signRefreshToken(payload);

    res.status(201).json({
      ok: true,
      data: {
        token,
        refresh_token,
        usuario: {
          id_usuario: usuario.id_usuario,
          id_rol: usuario.id_rol,
          id_sucursal: usuario.id_sucursal,
          nombre: usuario.nombre,
          apellido: usuario.apellido ?? null,
          email: usuario.email,
        },
      },
    });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error interno del servidor';
    res.status(500).json({ ok: false, mensaje });
  }
};

export const refreshToken = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { refresh_token } = req.body as { refresh_token?: string };

    if (!refresh_token) {
      res.status(400).json({ ok: false, mensaje: 'Refresh token requerido' });
      return;
    }

    if (revokedRefreshTokens.has(refresh_token)) {
      res.status(401).json({ ok: false, mensaje: 'Refresh token invalido' });
      return;
    }

    const secret = getJwtSecret();

    if (!secret) {
      res.status(500).json({ ok: false, mensaje: 'JWT_SECRET no configurado' });
      return;
    }

    const decoded = jwt.verify(refresh_token, secret);

    if (!isTokenPayload(decoded) || decoded.tipo !== 'refresh') {
      res.status(401).json({ ok: false, mensaje: 'Refresh token invalido' });
      return;
    }

    const { rows } = await pool.query<UsuarioRow>(
      `
      SELECT u.id_usuario, u.id_rol, u.id_sucursal, u.nombre, u.apellido, u.email, u.password, u.activo,
             s.nombre AS sucursal_nombre
      FROM usuarios u
      LEFT JOIN sucursales s ON s.id_sucursal = u.id_sucursal
      WHERE u.id_usuario = $1
      LIMIT 1
      `,
      [decoded.id_usuario]
    );

    if (rows.length === 0 || !rows[0].activo) {
      res.status(401).json({ ok: false, mensaje: 'Usuario no valido' });
      return;
    }

    const token = signAccessToken({
      id_usuario: rows[0].id_usuario,
      id_rol: rows[0].id_rol,
      id_sucursal: rows[0].id_sucursal,
    });

    res.json({ ok: true, data: { token, refresh_token } });
  } catch {
    res.status(401).json({ ok: false, mensaje: 'Refresh token invalido' });
  }
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    const { refresh_token } = req.body as { refresh_token?: string };

    if (!refresh_token) {
      res.status(400).json({ ok: false, mensaje: 'Refresh token requerido' });
      return;
    }

    revokedRefreshTokens.add(refresh_token);

    res.json({ ok: true, data: { mensaje: 'Sesion cerrada' } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
};

export const me = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.usuario) {
      res.status(401).json({ ok: false, mensaje: 'No autenticado' });
      return;
    }

    const { rows } = await pool.query<UsuarioRow>(
      `
      SELECT u.id_usuario, u.id_rol, u.id_sucursal, u.nombre, u.apellido, u.email, u.password, u.activo,
             s.nombre AS sucursal_nombre
      FROM usuarios u
      LEFT JOIN sucursales s ON s.id_sucursal = u.id_sucursal
      WHERE u.id_usuario = $1
      LIMIT 1
      `,
      [req.usuario.id_usuario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' });
      return;
    }

    const usuario = rows[0];

    res.json({
      ok: true,
      data: {
        usuario: {
          id_usuario: usuario.id_usuario,
          codigo: codigoUsuario(usuario.id_usuario),
          id_rol: usuario.id_rol,
          id_sucursal: usuario.id_sucursal,
          nombre: usuario.nombre,
          apellido: usuario.apellido ?? null,
          email: usuario.email,
          sucursal_nombre: usuario.sucursal_nombre ?? null,
        },
      },
    });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
};
