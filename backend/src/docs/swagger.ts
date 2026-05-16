import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'API Cadena de Suministros',
      version: '1.0.0'
    },
    servers: [{ url: '/api/v1' }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      responses: {
        Ok: {
          description: 'Respuesta exitosa'
        },
        BadRequest: {
          description: 'Solicitud invalida'
        },
        Unauthorized: {
          description: 'No autorizado'
        },
        ServerError: {
          description: 'Error interno del servidor'
        }
      }
    }
  },
  apis: ['./src/routes/*.ts']
};

export const swaggerSpec = swaggerJsdoc(options);
console.log('Swagger rutas encontradas:', (swaggerSpec as any).paths ? Object.keys((swaggerSpec as any).paths) : 'NINGUNA');