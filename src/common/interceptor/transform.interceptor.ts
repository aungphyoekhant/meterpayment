import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiResponse } from './response.interface';
import { RESPONSE_MESSAGE } from '../decorators/response-message.decorator';

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T>
> {
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T>> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest();
    const response = ctx.getResponse();
    const statusCode = response.statusCode;
    const fullUrl = request.url;

    const handlerMessage = this.reflector.getAllAndOverride<string>(
      RESPONSE_MESSAGE,
      [context.getHandler(), context.getClass()],
    );

    return next.handle().pipe(
      map((result) => {
        const hasMessage =
          result && typeof result === 'object' && 'message' in result;

        const message =
          handlerMessage ||
          (hasMessage ? result.message : 'Operation successful');

        let payload = result;
        if (hasMessage) {
          const { message: _, ...rest } = result;
          payload = rest;
        }

        return {
          success: true,
          statusCode: statusCode,
          message,
          data: payload,
          timestamp: new Date().toISOString(),
          url: fullUrl,
        };
      }),
    );
  }
}
