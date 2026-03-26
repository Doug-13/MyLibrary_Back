import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateJournalEntryDto {
  @IsEnum(['comment', 'highlight', 'scribble', 'memory'], {
    message: 'type deve ser: comment, highlight, scribble ou memory',
  })
  type!: 'comment' | 'highlight' | 'scribble' | 'memory';

  @IsOptional()
  @IsEnum(['public', 'private'], {
    message: 'visibility deve ser: public ou private',
  })
  visibility?: 'public' | 'private';

  @IsString()
  @IsNotEmpty({ message: 'content não pode ser vazio' })
  @MaxLength(4000, { message: 'content deve ter no máximo 4000 caracteres' })
  content!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page deve ser um número inteiro' })
  @Min(1, { message: 'page deve ser maior que zero' })
  page?: number | null;
}