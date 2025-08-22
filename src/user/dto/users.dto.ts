// import { IsNotEmpty, IsOptional, IsEmail, IsString, IsArray, IsDateString } from 'class-validator';

// export class CreateUserDTO {
//   @IsNotEmpty()
//   @IsString()
//   readonly nome_completo!: string;

//   @IsOptional()
//   @IsString()
//   readonly username?: string;

//   @IsNotEmpty()
//   @IsString()
//   readonly idFirebase!: string;

//   @IsOptional()
//   @IsEmail()
//   readonly email?: string;

//   @IsOptional()
//   @IsString()
//   readonly telefone?: string;

//   @IsOptional()
//   @IsString()
//   readonly sobremim?: string;

//   @IsOptional()
//   @IsString()
//   readonly foto_perfil?: string;

//   @IsOptional()
//   @IsString()
//   readonly endereco?: string;

//   @IsOptional()
//   @IsDateString()
//   readonly data_nascimento?: string;

//   @IsOptional()
//   @IsString()
//   readonly visibilidade_biblioteca?: string;

//   @IsOptional()
//   @IsArray()
//   @IsString({ each: true })
//   readonly generos_favoritos?: string[];

//   @IsOptional()
//   @IsString()
//   readonly cod_usuario?: string;

//   @IsOptional()
//   @IsDateString()
//   readonly data_cadastro?: string;

//   @IsOptional()
//   @IsString()
//   readonly expoPushToken?: string; // Campo adicionado
// }
// src/users/dto/users.dto.ts
import {
  IsNotEmpty,
  IsOptional,
  IsEmail,
  IsString,
  IsArray,
  IsDateString,
  IsEnum,
  IsBoolean,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';  // ✅ CORRETO
import { PartialType } from '@nestjs/mapped-types'; // ou '@nestjs/swagger'

// ---- Enums recomendados ----
export enum LibraryVisibility {
  PUBLIC = 'public',
  FRIENDS = 'friends',
  PRIVATE = 'private',
}

export enum ThemePref {
  LIGHT = 'light',
  DARK = 'dark',
  SYSTEM = 'system',
}

export enum LanguagePref {
  PT_BR = 'pt-BR',
  EN_US = 'en-US',
}

// ---- Sub-DTO para notificações ----
export class NotificationsDTO {
  @IsOptional() @IsBoolean() push?: boolean;          // notificações push no app
  @IsOptional() @IsBoolean() email?: boolean;         // notificações por e-mail
  @IsOptional() @IsBoolean() loanRequests?: boolean;  // pedidos de empréstimo
  @IsOptional() @IsBoolean() returns?: boolean;       // devoluções
  @IsOptional() @IsBoolean() friends?: boolean;       // eventos sociais/amizades
}

// ---- DTO principal (Create) ----
export class CreateUserDTO {
  @IsNotEmpty()
  @IsString()
  readonly nome_completo!: string;

  @IsOptional()
  @IsString()
  readonly username?: string;

  @IsNotEmpty()
  @IsString()
  readonly idFirebase!: string;

  // Se o fluxo exigir email obrigatório no login Google,
  // troque para @IsNotEmpty()
  @IsOptional()
  @IsEmail()
  readonly email?: string;

  @IsOptional() @IsString() readonly telefone?: string;
  @IsOptional() @IsString() readonly sobremim?: string;
  @IsOptional() @IsString() readonly foto_perfil?: string;
  @IsOptional() @IsString() readonly endereco?: string;
  @IsOptional() @IsDateString() readonly data_nascimento?: string;

  // 🔽 Visibilidade agora com enum
  @IsOptional()
  @IsEnum(LibraryVisibility)
  readonly visibilidade_biblioteca?: LibraryVisibility;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  readonly generos_favoritos?: string[];

  @IsOptional() @IsString() readonly cod_usuario?: string;
  @IsOptional() @IsDateString() readonly data_cadastro?: string;
  @IsOptional() @IsString() readonly expoPushToken?: string;

  // 🔽 Novas preferências
  @IsOptional()
  @IsEnum(ThemePref)
  readonly theme?: ThemePref;               // 'light' | 'dark' | 'system'

  @IsOptional()
  @IsEnum(LanguagePref)
  readonly language?: LanguagePref;         // 'pt-BR' | 'en-US'

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationsDTO)
  readonly notifications?: NotificationsDTO;
}

// ---- DTO para atualização de preferências ----
export class UpdateUserPrefsDTO {
  @IsOptional() @IsEnum(ThemePref) theme?: ThemePref;
  @IsOptional() @IsEnum(LanguagePref) language?: LanguagePref;
  @IsOptional() @IsEnum(LibraryVisibility) visibilidade_biblioteca?: LibraryVisibility;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationsDTO)
  notifications?: NotificationsDTO;
}

// (opcional) DTO genérico de update baseado no Create
export class UpdateUserDTO extends PartialType(CreateUserDTO) {}

