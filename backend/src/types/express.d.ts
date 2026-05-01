import 'express';

declare global {
  namespace Express {
    interface Request {
      usuario?: {
        id_usuario: number;
        id_rol: number;
        id_sucursal: number | null;
      };
    }
  }
}

export {};
