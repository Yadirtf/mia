// shared/logger/logger.js
// Logger centralizado usando Pino (más rápido que Winston para Node.js)

import pino from 'pino';

const isDev = process.env.NODE_ENV !== 'production';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  ...(isDev && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss',
        ignore: 'pid,hostname',
        messageFormat: '🤖 MIA | {msg}',
      },
    },
  }),
  base: {
    service: 'mia-api',
    env: process.env.NODE_ENV || 'development',
  },
  redact: {
    paths: ['*.accessToken', '*.password', '*.passwordHash', '*.appSecret'],
    censor: '[REDACTED]',
  },
});
