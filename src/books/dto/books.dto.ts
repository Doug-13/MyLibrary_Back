import {
  IsNotEmpty,
  IsIn,
  IsOptional,
  IsArray,
  IsString,
  IsNumber,
  Min,
  Max,
} from 'class-validator';

export class CreateBooksDTO {
  // ⚠️ No seu service você gera book_id automaticamente.
  // Deixe opcional para não quebrar o POST do app.
  @IsOptional()
  @IsString()
  readonly book_id?: string;

  @IsNotEmpty()
  @IsString()
  readonly title!: string;

  @IsNotEmpty()
  @IsString()
  readonly author!: string;

  @IsOptional()
  @IsString()
  readonly isbn?: string;

  @IsOptional()
  @IsString()
  readonly publisher?: string;

  @IsOptional()
  @IsString()
  readonly publishedDate?: string;

  // ✅ NOVO: prateleira (onde o livro fica)
  @IsOptional()
  @IsString()
  readonly prateleira?: string;

  // ✅ seu “tipo do livro” (no app você manda genre como bookType)
  @IsOptional()
  @IsString()
  readonly genre?: string;

  @IsOptional()
  @IsString()
  readonly description?: string;

  @IsOptional()
  @IsIn(['lido', 'não lido', 'lendo'])
  @IsString()
  readonly status?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  readonly rating?: number;

  @IsNotEmpty()
  @IsString()
  readonly owner_id!: string;

  @IsOptional()
  @IsIn(['public', 'private'])
  @IsString()
  readonly visibility?: string;

  @IsOptional()
  @IsString()
  readonly image_url?: string;

  @IsOptional()
  @IsNumber()
  readonly page_count?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  readonly categories?: string[];

  @IsOptional()
  @IsString()
  readonly language?: string;

  @IsOptional()
  @IsString()
  readonly edition?: string;

  @IsOptional()
  @IsNumber()
  readonly currentPage?: number;

  // (Opcional) se você estiver salvando esses campos vindos do Google Books:
  @IsOptional()
  @IsNumber()
  readonly api_average_rating?: number;

  @IsOptional()
  @IsNumber()
  readonly api_ratings_count?: number;

  // (Opcional) se você estiver salvando source/provider (como no payload do seu app):
  @IsOptional()
  readonly source?: any;
}
