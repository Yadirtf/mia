// interfaces/http/middlewares/AuthMiddleware.js
// Middleware de autenticación JWT para proteger rutas del API

import { prisma } from '../../../infrastructure/database/prisma/client.js';

export async function authMiddleware(request, reply) {
  try {
    // Verifica y decodifica el JWT (fastify-jwt lo hace automáticamente)
    await request.jwtVerify();

    // Cargar el usuario de la BD para verificar que aún existe y está activo
    const user = await prisma.user.findUnique({
      where: { id: request.user.userId },
      select: {
        id: true,
        tenantId: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return reply.status(401).send({ error: 'Sesión inválida o usuario inactivo' });
    }

    // Inyectar el usuario en el request para usarlo en los controllers
    request.currentUser = user;
    request.tenantId = user.tenantId;

  } catch (err) {
    return reply.status(401).send({ error: 'Token inválido o expirado' });
  }
}

/**
 * Middleware de autorización por rol
 * Uso: app.addHook('preHandler', requireRole(['OWNER', 'ADMIN']))
 */
export function requireRole(roles) {
  return async function(request, reply) {
    if (!request.currentUser) {
      return reply.status(401).send({ error: 'No autenticado' });
    }

    if (!roles.includes(request.currentUser.role)) {
      return reply.status(403).send({
        error: 'Acceso denegado',
        message: `Esta acción requiere rol: ${roles.join(' o ')}`,
      });
    }
  };
}
