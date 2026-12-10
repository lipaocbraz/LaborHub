import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

/** Protege rotas que exigem conta. Poe o id da pessoa em req.usuarioId. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { usuarioId?: string }>();
    const cabecalho = req.headers.authorization ?? '';
    const [tipo, token] = cabecalho.split(' ');
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('faça login para continuar');
    }
    try {
      const dados = await this.jwt.verifyAsync<{ sub: string }>(token, {
        secret: this.config.get<string>('JWT_SECRET'),
      });
      req.usuarioId = dados.sub;
      return true;
    } catch {
      // Expirado, assinatura errada, formato quebrado: tudo vira a mesma
      // resposta. Detalhar ajuda quem esta tentando adivinhar.
      throw new UnauthorizedException('sessão inválida');
    }
  }
}
