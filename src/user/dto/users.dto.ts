import { IsNotEmpty, IsOptional, IsEmail, IsString, IsArray, IsDateString } from 'class-validator';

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

  @IsOptional()
  @IsEmail()
  readonly email?: string;

  @IsOptional()
  @IsString()
  readonly telefone?: string;

  @IsOptional()
  @IsString()
  readonly sobremim?: string;

  @IsOptional()
  @IsString()
  readonly foto_perfil?: string;

  @IsOptional()
  @IsString()
  readonly endereco?: string;

  @IsOptional()
  @IsDateString()
  readonly data_nascimento?: string;

  @IsOptional()
  @IsString()
  readonly visibilidade_biblioteca?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  readonly generos_favoritos?: string[];

  @IsOptional()
  @IsString()
  readonly cod_usuario?: string;

  @IsOptional()
  @IsDateString()
  readonly data_cadastro?: string;

  @IsOptional()
  @IsString()
  readonly expoPushToken?: string; // Campo adicionado
}
