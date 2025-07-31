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
  @IsNotEmpty()
  @IsString()
  readonly book_id!: string;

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

  @IsNotEmpty()
  @IsString()
  readonly publishedDate!: string;

  @IsOptional()
  @IsString()
  readonly genre?: string;

  @IsOptional()
  @IsString()
  readonly description?: string;

  @IsIn(['lido', 'não lido', 'lendo'])
  @IsString()
  readonly status!: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  readonly rating?: number;

  @IsNotEmpty()
  @IsString()
  readonly owner_id!: string;

  @IsIn(['public', 'private'])
  @IsString()
  readonly visibility!: string;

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
  currentPage?: number;
}
