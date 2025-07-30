import { IsNotEmpty, IsIn, IsOptional, IsArray, IsString } from 'class-validator';
export class CreateBooksDTO {
  @IsNotEmpty()
  readonly book_id: string;

  @IsNotEmpty()
  readonly title: string;

  @IsNotEmpty()
  readonly author: string;

  @IsOptional()
  readonly isbn?: string;

  @IsOptional()
  readonly publisher?: string;

  @IsNotEmpty()
  readonly publishedDate: string;

  @IsOptional()
  readonly genre?: string;

  @IsOptional()
  readonly description?: string;

  @IsIn(['lido', 'não lido', 'lendo'])
  readonly status: string;

  @IsOptional()
  @IsString()
  readonly rating?: string;

  @IsNotEmpty()
  readonly owner_id: string;

  @IsIn(['public', 'private'])
  readonly visibility: string;

  @IsOptional()
  readonly image_url?: string;

  @IsOptional()
  readonly page_count?: number;

  @IsOptional()
  readonly categories?: string;

  @IsOptional()
  readonly language?: string;

  @IsOptional()
  readonly edition?: string;

  // Remover readonly para permitir alteração
  @IsOptional()
  currentPage?: number;
}
