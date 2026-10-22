import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const status = this.statusOf(exception);

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      // The stack is the only place the real cause exists.
      this.logger.error(
        `Unhandled error: ${(exception as Error)?.message}`,
        (exception as Error)?.stack,
      );
    }

    const exceptionResponse =
      exception instanceof HttpException
        ? exception.getResponse()
        : 'Internal server error';

    const message =
      typeof exceptionResponse === 'object' && exceptionResponse !== null
        ? (exceptionResponse as any).message
        : exceptionResponse;

    response.status(status).json({
      success: false,
      statusCode: status,
      message: Array.isArray(message) ? message[0] : message,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Turns a database rule into a status the client can act on. A unique
   * constraint is a conflict the caller can fix, not a server fault.
   */
  private statusOf(exception: unknown): number {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }

    const code = (exception as { code?: unknown })?.code;
    if (typeof code === 'string' && code.startsWith('P')) {
      switch (code) {
        case 'P2002': // unique constraint
        case 'P2003': // foreign key
          return HttpStatus.BAD_REQUEST;
        case 'P2025': // record not found
          return HttpStatus.NOT_FOUND;
        default:
          return HttpStatus.INTERNAL_SERVER_ERROR;
      }
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }
}
