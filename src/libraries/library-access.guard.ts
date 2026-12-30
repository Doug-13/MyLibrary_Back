import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model, isValidObjectId } from 'mongoose';
import { LibraryMember } from './schemas/library.schemas';

const ADMIN_KEY = 'libraryAdmin';
/** Só administradores da biblioteca (dados da biblioteca e equipe). */
export const LibraryAdmin = () => SetMetadata(ADMIN_KEY, true);

/**
 * Há dados pessoais de leitores aqui, então o login é SEMPRE exigido, mesmo com
 * AUTH_MODE=permissive. Rotas com :libraryId exigem fazer parte da equipe.
 */
@Injectable()
export class LibraryAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectModel(LibraryMember.name) private readonly members: Model<LibraryMember>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const userId = req.user?.id;
    if (!userId) throw new UnauthorizedException('Login necessário');

    for (const [name, value] of Object.entries(req.params || {})) {
      if (name.endsWith('Id') && !isValidObjectId(value)) {
        throw new NotFoundException('Registro não encontrado');
      }
    }

    const libraryId = req.params?.libraryId;
    if (!libraryId) return true;

    const member = await this.members.findOne({ libraryId, userId }).lean().exec();
    // 404 e não 403: não confirma para estranhos que a biblioteca existe.
    if (!member) throw new NotFoundException('Biblioteca não encontrada');

    const adminOnly = this.reflector.getAllAndOverride<boolean>(ADMIN_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (adminOnly && member.role !== 'admin') {
      throw new ForbiddenException('Apenas administradores da biblioteca');
    }
    req.libraryRole = member.role;
    return true;
  }
}
