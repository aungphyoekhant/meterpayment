import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

// Express Request ထဲတွင် requestId နှင့် user ပါဝင်ကြောင်း TypeScript သိစေရန်
declare module 'express' {
  interface Request {
    requestId?: string;
    user?: {
      id: string | number;
      [key: string]: any;
    };
  }
}

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const requestId = (req.headers['x-request-id'] as string) || uuidv4();
    
    req.requestId = requestId;
    
    res.setHeader('x-request-id', requestId); 
    
    next();
  }
}