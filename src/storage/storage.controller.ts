// src/storage/storage.controller.ts
import { Body, Controller, Get, HttpCode, Post, Req, UnauthorizedException } from '@nestjs/common';
import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import { AuthUser, Public } from '../auth/decorators';
import { StorageService, UPLOAD_KINDS, UploadKind } from './storage.service';

export class CreateUploadUrlDto {
  @IsIn(UPLOAD_KINDS)
  kind!: UploadKind;

  @IsString()
  @IsNotEmpty()
  contentType!: string;
}

export class DeleteFileDto {
  @IsString()
  @IsNotEmpty()
  url!: string;
}

function requireUid(req: any): string {
  const user = req.user as AuthUser | undefined;
  // Mesmo no AUTH_MODE=permissive, upload exige login (a pasta do arquivo é o UID).
  if (!user?.uid) throw new UnauthorizedException('Login necessário para enviar arquivos');
  return user.uid;
}

@Controller('storage')
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  /** Avatares prontos que o usuário pode escolher como foto de perfil. */
  @Public()
  @Get('avatars')
  avatars() {
    return this.storage.listAvatars();
  }

  /** Devolve uma URL assinada (PUT, 10 min) para o app enviar o arquivo direto ao R2. */
  @Post('upload-url')
  @HttpCode(200)
  createUploadUrl(@Req() req: any, @Body() dto: CreateUploadUrlDto) {
    return this.storage.createUploadUrl(dto.kind, requireUid(req), dto.contentType);
  }

  /** Apaga um arquivo do próprio usuário. URLs antigas do Firebase são ignoradas. */
  @Post('delete')
  @HttpCode(200)
  delete(@Req() req: any, @Body() dto: DeleteFileDto) {
    return this.storage.deleteForUser(dto.url, requireUid(req));
  }
}
