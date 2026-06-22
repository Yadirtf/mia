// infrastructure/database/prisma/client.js
// Singleton de Prisma Client para toda la aplicación

import { PrismaClient } from '@prisma/client';
import { logger } from '../../../shared/logger/logger.js';

const globalForPrisma = globalThis;

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development'
    ? [{ emit: 'event', level: 'query' }, 'warn', 'error']
    : ['warn', 'error'],
});

if (process.env.NODE_ENV === 'development') {
  prisma.$on('query', (e) => {
    if (e.duration > 100) { // Solo logear queries lentas (>100ms)
      logger.debug({ query: e.query, duration: `${e.duration}ms` }, 'Query lenta detectada');
    }
  });
}

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
