import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import * as winston from 'winston';
import 'winston-daily-rotate-file';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private readonly logger: winston.Logger;

  constructor() {
    this.logger = winston.createLogger({
      level: 'info',
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
            winston.format.printf(({ timestamp, level, message }) => {
              let colorCode = '\x1b[32m';

              if (typeof message === 'object' && message !== null) {
                const statusCode = (message as any).statusCode;
                if (statusCode >= 500) {
                  colorCode = '\x1b[31m';
                } else if (statusCode >= 400) {
                  colorCode = '\x1b[33m';
                }
              }

              const resetColor = '\x1b[0m';
              const msg =
                typeof message === 'object'
                  ? JSON.stringify(message, null, 2)
                  : message;

              return `${colorCode}[Nest] - ${timestamp} [HTTP] ${level.toUpperCase()}: ${msg}${resetColor}`;
            }),
          ),
        }),

        new winston.transports.DailyRotateFile({
          filename: 'logs/application-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          zippedArchive: true,
          maxSize: '20m',
          maxFiles: '14d',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json(),
          ),
        }),
      ],
    });
  }

  use(req: Request, res: Response, next: NextFunction) {
    const { method, originalUrl, ip, query, body } = req;
    const userAgent = req.get('user-agent') || '';
    const startTime = Date.now();

    let responseBody: any = '';
    const originalSend = res.send;
    res.send = function (data) {
      responseBody = data;
      return originalSend.apply(this, arguments);
    };

    res.on('finish', () => {
      const { statusCode } = res;
      const duration = Date.now() - startTime;
      const requestId = req.requestId || 'UNKNOWN';

      const userId = req.user?.id || req.user?.sub || 'ANONYMOUS';

      const sanitizedBody = { ...body };
      [
        'password',
        'token',
        'secret',
        'registrationKey',
        'signature',
        'phone',
        'cardIdentifier',
      ].forEach((key) => {
        if (sanitizedBody[key]) sanitizedBody[key] = '***REDACTED***';
      });

      let parsedResponse = responseBody;
      try {
        if (typeof responseBody === 'string') {
          parsedResponse = JSON.parse(responseBody);
        }
      } catch (e) {}

      const logPayload = {
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        requestId,
        userId,
        method,
        url: originalUrl,
        query: Object.keys(query).length > 0 ? query : undefined,
        body:
          method !== 'GET' && Object.keys(sanitizedBody).length > 0
            ? sanitizedBody
            : undefined,
        statusCode,
        durationMs: duration,
        error: statusCode >= 400 ? parsedResponse : undefined,
        ip,
        userAgent,
      };

      if (statusCode >= 500) {
        this.logger.error(logPayload);
      } else if (statusCode >= 400) {
        this.logger.warn(logPayload);
      } else {
        this.logger.info(logPayload);
      }
    });

    next();
  }
}
