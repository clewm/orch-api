import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { ConfigService } from '../config/config.service';

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  constructor(private readonly cfg: ConfigService) {}

  use(req: Request, _res: Response, next: NextFunction) {
    const auth = req.headers['authorization'] || req.headers['x-api-key'];
    const expected = this.cfg.getLocalApiKey();
    let token = '';
    if (typeof auth === 'string') {
      token = auth.startsWith('Bearer ') ? auth.slice(7) : auth;
    }
    if (!token || token !== expected) {
      throw new UnauthorizedException('invalid local api key');
    }
    next();
  }
}
