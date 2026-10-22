import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SSE_METADATA } from '@nestjs/common/constants';
import { ApiResponse } from './response.interface';
import { RESPONSE_MESSAGE } from '../decorators/response-message.decorator';

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest();
    const response = ctx.getResponse();
    const statusCode = response.statusCode;
    const fullUrl = request.url; 

    const handlerMessage = this.reflector.getAllAndOverride<string>(
      RESPONSE_MESSAGE,
      [context.getHandler(), context.getClass()],
    );

    // An SSE stream has its own frame format: the value the handler emits is
    // the event payload. Wrapping it in the envelope would nest every event
    // one level deeper than the API contract documents.
    const isSse = this.reflector.getAllAndOverride<boolean>(SSE_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isSse) {
      return next.handle();
    }

    return next.handle().pipe(
      map((result) => {
        const hasMessage = result && typeof result === 'object' && 'message' in result;
        
        const message = handlerMessage || (hasMessage ? (result as any).message : 'Operation successful');

        let payload = result;
        if (hasMessage) {
          const { message: _, ...rest } = result as any;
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