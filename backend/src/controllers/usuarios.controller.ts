import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db/pool';
import { codigoUsuario } from '../utils/nomenclatura';

interface UsuarioRow {
  id_usuario: number;
  id_rol: number;
  id_sucursal: number | null;
  nombre: string;
  apellido: string | null;
  email: string;
  activo: boolean;
  codigo?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = parseInt(rawValue, 10);
  return isNaN(parsed) ? null : parsed;
};

export const listarUsuarios = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<UsuarioRow>(
      `
      SELECT id_usuario, id_rol, id_sucursal, nombre, apellido, email, activo
      FROM usuarios
      WHERE activo = true
      ORDER BY id_usuario
      `
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoUsuario(row.id_usuario) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar usuarios' });
  }
};

export const obtenerUsuario = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idUsuario = parseId(req.params.id);

    if (!idUsuario) {
      res.status(400).json({ ok: false, mensaje: 'Id de usuario invalido' });
      return;
    }

    const { rows } = await pool.query<UsuarioRow>(
      `
      SELECT id_usuario, id_rol, id_sucursal, nombre, apellido, email, activo
      FROM usuarios
      WHERE id_usuario = $1 AND activo = true
      `,
      [idUsuario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoUsuario(rows[0].id_usuario) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener usuario' });
  }
};

export const crearUsuario = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { nombre, email, password, id_rol, id_sucursal } = req.body as {
      nombre?: string;
      email?: string;
      password?: string;
      id_rol?: number;
      id_sucursal?: number | null;
    };

    if (!nombre || !email || !password || !id_rol) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const seqResult = await pool.query<{ nextval: string }>("SELECT nextval('usuarios_id_usuario_seq') AS nextval");
    const nextId = Number(seqResult.rows[0].nextval);
    const codigo = `USR-${String(nextId).padStart(5, '0')}`;

    const { rows } = await pool.query<UsuarioRow>(
      `
      INSERT INTO usuarios (id_usuario, codigo, nombre, email, password, id_rol, id_sucursal, activo)
      VALUES ($1, $2, $3, $4, $5, $6, $7, true)
      RETURNING id_usuario, id_rol, id_sucursal, nombre, email, activo
      `,
      [nextId, codigo, nombre, email, hashedPassword, id_rol, id_sucursal ?? null]
    );

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoUsuario(rows[0].id_usuario) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear usuario' });
  }
};

export const actualizarUsuario = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idUsuario = parseId(req.params.id);
    const { nombre, email, id_rol, id_sucursal } = req.body as {
      nombre?: string;
      email?: string;
      id_rol?: number;
      id_sucursal?: number | null;
    };

    if (!idUsuario) {
      res.status(400).json({ ok: false, mensaje: 'Id de usuario invalido' });
      return;
    }

    if (!nombre || !email || !id_rol) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const { rows } = await pool.query<UsuarioRow>(
      `
      UPDATE usuarios
      SET nombre = $1, email = $2, id_rol = $3, id_sucursal = $4
      WHERE id_usuario = $5 AND activo = true
      RETURNING id_usuario, id_rol, id_sucursal, nombre, email, activo
      `,
      [nombre, email, id_rol, id_sucursal ?? null, idUsuario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoUsuario(rows[0].id_usuario) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar usuario' });
  }
};

export const actualizarPassword = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idUsuario = parseId(req.params.id);
    const { current_password, new_password } = req.body as {
      current_password?: string;
      new_password?: string;
    };

    if (!idUsuario) {
      res.status(400).json({ ok: false, mensaje: 'Id de usuario invalido' });
      return;
    }

    if (!current_password || !new_password) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const userResult = await pool.query<{ password: string }>(
      `
      SELECT password
      FROM usuarios
      WHERE id_usuario = $1 AND activo = true
      `,
      [idUsuario]
    );

    if (userResult.rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' });
      return;
    }

    const passwordValida = await bcrypt.compare(current_password, userResult.rows[0].password);

    if (!passwordValida) {
      res.status(400).json({ ok: false, mensaje: 'Contraseña actual incorrecta' });
      return;
    }

    const hashedPassword = await bcrypt.hash(new_password, 10);

    const { rows } = await pool.query<UsuarioRow>(
      `
      UPDATE usuarios
      SET password = $1
      WHERE id_usuario = $2 AND activo = true
      RETURNING id_usuario, id_rol, id_sucursal, nombre, apellido, email, activo
      `,
      [hashedPassword, idUsuario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoUsuario(rows[0].id_usuario) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar password' });
  }
};

export const eliminarUsuario = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idUsuario = parseId(req.params.id);

    if (!idUsuario) {
      res.status(400).json({ ok: false, mensaje: 'Id de usuario invalido' });
      return;
    }

    const { rows } = await pool.query<UsuarioRow>(
      `
      UPDATE usuarios
      SET activo = false
      WHERE id_usuario = $1 AND activo = true
      RETURNING id_usuario, id_rol, id_sucursal, nombre, email, activo
      `,
      [idUsuario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' });
      return;
    }

    res.json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar usuario' });
  }
};

export const obtenerEstadoTracking = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idUsuario = parseId(req.params.id);

    if (!idUsuario) {
      res.status(400).json({ ok: false, mensaje: 'Id de usuario invalido' });
      return;
    }

    if (!req.usuario) {
      res.status(401).json({ ok: false, mensaje: 'No autenticado' });
      return;
    }

    if (req.usuario.id_usuario !== idUsuario && req.usuario.id_rol !== 1) {
      res.status(403).json({ ok: false, mensaje: 'No autorizado para consultar este estado' });
      return;
    }

    const { rows } = await pool.query(
      `
      SELECT id_usuario, id_rol, activo, estado_disponibilidad, location_tracking_enabled
      FROM usuarios
      WHERE id_usuario = $1
      `,
      [idUsuario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' });
      return;
    }

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener estado de tracking' });
  }
};

export const actualizarEstadoTracking = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idUsuario = parseId(req.params.id);

    if (!idUsuario) {
      res.status(400).json({ ok: false, mensaje: 'Id de usuario invalido' });
      return;
    }

    if (!req.usuario) {
      res.status(401).json({ ok: false, mensaje: 'No autenticado' });
      return;
    }

    if (req.usuario.id_usuario !== idUsuario && req.usuario.id_rol !== 1) {
      res.status(403).json({ ok: false, mensaje: 'No autorizado para actualizar este estado' });
      return;
    }

    const { estado_disponibilidad } = req.body as {
      estado_disponibilidad?: string;
    };

    if (!estado_disponibilidad) {
      res.status(400).json({ ok: false, mensaje: 'estado_disponibilidad es requerido' });
      return;
    }

    const allowedStates = ['disponible', 'ocupado', 'offline'];
    if (!allowedStates.includes(estado_disponibilidad)) {
      res.status(400).json({ ok: false, mensaje: 'estado_disponibilidad no permitido' });
      return;
    }

    const { rows } = await pool.query(
      `
      UPDATE usuarios
      SET estado_disponibilidad = $1
      WHERE id_usuario = $2
      RETURNING id_usuario, estado_disponibilidad
      `,
      [estado_disponibilidad, idUsuario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' });
      return;
    }

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar estado de tracking' });
  }
};
