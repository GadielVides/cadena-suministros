import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';

interface TokenPayload extends JwtPayload {
  id_usuario: number;
  id_rol: number;
  id_sucursal: number | null;
}

const isTokenPayload = (payload: unknown): payload is TokenPayload => {
  if (!payload || typeof payload !== 'object') {
    return false;
  }

  const record = payload as Record<string, unknown>;

  return (
    typeof record.id_usuario === 'number' &&
    typeof record.id_rol === 'number' &&
    (typeof record.id_sucursal === 'number' || record.id_sucursal === null)
  );
};

export const verificarToken = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, mensaje: 'Token no proporcionado' });
    return;
  }

  const token = authHeader.replace('Bearer ', '').trim();
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    res.status(500).json({ ok: false, mensaje: 'JWT_SECRET no configurado' });
    return;
  }

  try {
    const decoded = jwt.verify(token, secret);

    if (!isTokenPayload(decoded)) {
      res.status(401).json({ ok: false, mensaje: 'Token inválido' });
      return;
    }

    req.usuario = {
      id_usuario: decoded.id_usuario,
      id_rol: decoded.id_rol,
      id_sucursal: decoded.id_sucursal,
    };

    next();
  } catch {
    res.status(401).json({ ok: false, mensaje: 'Token inválido' });
  }
};

export const verificarRol = (...roles: number[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.usuario) {
      res.status(401).json({ ok: false, mensaje: 'No autenticado' });
      return;
    }

    if (!roles.includes(req.usuario.id_rol)) {
      res.status(403).json({ ok: false, mensaje: 'Sin permisos' });
      return;
    }

    next();
  };
};
