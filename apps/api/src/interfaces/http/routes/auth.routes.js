// interfaces/http/routes/auth.routes.js
// Rutas de autenticación: registro, login, refresh token

import bcrypt from 'bcryptjs';
import { prisma } from '../../../infrastructure/database/prisma/client.js';
import { logger } from '../../../shared/logger/logger.js';

export async function authRoutes(fastify) {

  // ─── POST /auth/register — Registro de nuevo negocio ──────
  fastify.post('/register', {
    schema: {
      body: {
        type: 'object',
        required: ['businessName', 'email', 'password', 'ownerName'],
        properties: {
          businessName: { type: 'string', minLength: 2 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8 },
          ownerName: { type: 'string', minLength: 2 },
          industry: { type: 'string' },
          phone: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const { businessName, email, password, ownerName, industry, phone } = request.body;

    // Verificar si el email ya existe
    const existingUser = await prisma.user.findFirst({ where: { email } });
    if (existingUser) {
      return reply.status(409).send({ error: 'Este email ya está registrado' });
    }

    // Generar slug único para el tenant
    const baseSlug = businessName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    let slug = baseSlug;
    let slugExists = await prisma.tenant.findUnique({ where: { slug } });
    let counter = 1;
    while (slugExists) {
      slug = `${baseSlug}-${counter++}`;
      slugExists = await prisma.tenant.findUnique({ where: { slug } });
    }

    // Crear tenant y usuario dueño en transacción
    const passwordHash = await bcrypt.hash(password, 12);

    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: businessName,
          slug,
          email,
          phone,
          industry,
          settings: {
            botName: 'Asistente',
            botTone: 'professional',
            language: 'es',
            greeting: `¡Hola! Soy el asistente virtual de ${businessName}. ¿En qué puedo ayudarte?`,
          },
        },
      });

      const user = await tx.user.create({
        data: {
          tenantId: tenant.id,
          name: ownerName,
          email,
          passwordHash,
          role: 'OWNER',
        },
      });

      return { tenant, user };
    });

    // Generar JWT
    const token = fastify.jwt.sign(
      { userId: result.user.id, tenantId: result.tenant.id, role: result.user.role },
      { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
    );

    logger.info({ tenantId: result.tenant.id, email }, '🎉 Nuevo negocio registrado');

    return reply.status(201).send({
      message: '¡Cuenta creada exitosamente!',
      token,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role,
      },
      tenant: {
        id: result.tenant.id,
        name: result.tenant.name,
        slug: result.tenant.slug,
        plan: result.tenant.plan,
      },
    });
  });

  // ─── POST /auth/login ──────────────────────────────────────
  fastify.post('/login', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const { email, password } = request.body;

    const user = await prisma.user.findFirst({
      where: { email },
      include: { tenant: true },
    });

    if (!user || !user.isActive) {
      return reply.status(401).send({ error: 'Credenciales incorrectas' });
    }

    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      return reply.status(401).send({ error: 'Credenciales incorrectas' });
    }

    if (user.tenant.status !== 'ACTIVE' && user.tenant.status !== 'TRIAL') {
      return reply.status(403).send({ error: 'Tu cuenta está suspendida. Contacta soporte.' });
    }

    // Actualizar lastLoginAt
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = fastify.jwt.sign(
      { userId: user.id, tenantId: user.tenantId, role: user.role },
      { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
    );

    logger.info({ userId: user.id, tenantId: user.tenantId }, 'Usuario autenticado');

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
      },
      tenant: {
        id: user.tenant.id,
        name: user.tenant.name,
        slug: user.tenant.slug,
        plan: user.tenant.plan,
        settings: user.tenant.settings,
      },
    };
  });

  // ─── GET /auth/me — Obtener usuario actual ─────────────────
  fastify.get('/me', {
    preHandler: [async (req, rep) => {
      try {
        await req.jwtVerify();
      } catch {
        return rep.status(401).send({ error: 'No autenticado' });
      }
    }],
  }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.userId },
      include: { tenant: true },
      omit: { passwordHash: true },
    });

    if (!user) return reply.status(404).send({ error: 'Usuario no encontrado' });

    return { user, tenant: user.tenant };
  });
}
