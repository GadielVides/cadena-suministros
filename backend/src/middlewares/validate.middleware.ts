import { Request, Response, NextFunction } from 'express';
import { ZodType } from 'zod';

export const validate = (schema: ZodType) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        ok: false,
        mensaje: 'Validacion fallida',
        errores: result.error.issues
      });
      return;
    }

    req.body = result.data as Record<string, unknown>;
    next();
  };
};
