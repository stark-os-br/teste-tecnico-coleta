import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';

export type AuthUser = { id: string; name: string; role: 'admin' | 'gestor' };

const IS_PUBLIC = 'isPublic';
/** Rota sem autenticação. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Usuário autenticado da requisição. */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});

/**
 * Guard global: toda rota exige `Authorization: Bearer <apiKey>`,
 * exceto as marcadas com @Public().
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string = req.headers.authorization ?? '';
    const key = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!key) throw new UnauthorizedException();

    const user = await this.prisma.user.findUnique({ where: { apiKey: key } });
    if (!user) throw new UnauthorizedException();

    req.user = { id: user.id, name: user.name, role: user.role } satisfies AuthUser;
    return true;
  }
}
