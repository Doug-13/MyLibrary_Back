import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { LIBRARY_ROLES, LibraryRole } from '../schemas/library.schemas';

/** Aceita campo vazio ('') além de ausente. */
const Filled = (key: string) => ValidateIf((o) => o[key] !== undefined && o[key] !== '');

export class LibrarySettingsDto {
  @IsOptional() @IsInt() @Min(1) @Max(365) loanDays?: number;
  @IsOptional() @IsInt() @Min(1) @Max(100) maxLoansPerReader?: number;
  @IsOptional() @IsInt() @Min(0) @Max(50) maxRenewals?: number;
  @IsOptional() @IsBoolean() blockOverdue?: boolean;
}

export class CreateLibraryDto {
  @IsString() @IsNotEmpty() @MaxLength(120) name!: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(40) state?: string;
  @IsOptional() @IsString() @MaxLength(200) address?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @Filled('email') @IsEmail() email?: string;
  @IsOptional() @ValidateNested() @Type(() => LibrarySettingsDto) settings?: LibrarySettingsDto;
}
export class UpdateLibraryDto extends PartialType(CreateLibraryDto) {}

export class TitleDto {
  @IsString() @IsNotEmpty() @MaxLength(300) title!: string;
  @IsOptional() @IsString() @MaxLength(300) author?: string;
  @IsOptional() @IsString() @MaxLength(20) isbn?: string;
  @IsOptional() @IsString() @MaxLength(200) publisher?: string;
  @IsOptional() @IsString() @MaxLength(20) publishedDate?: string;
  @IsOptional() @IsString() @MaxLength(80) category?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @Filled('image_url') @Matches(/^https?:\/\//) @MaxLength(1000) image_url?: string;
}
export class UpdateTitleDto extends PartialType(TitleDto) {}

export class AddCopiesDto {
  @IsInt() @Min(1) @Max(100) quantity!: number;
  /** Tombo próprio; só vale para 1 exemplar. Vazio = gerado em sequência. */
  @IsOptional() @IsString() @MaxLength(40) code?: string;
  @IsOptional() @IsString() @MaxLength(80) location?: string;
}
export class CreateTitleDto extends TitleDto {
  @IsOptional() @ValidateNested() @Type(() => AddCopiesDto) copies?: AddCopiesDto;
}

export class UpdateCopyDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(40) code?: string;
  @IsOptional() @IsString() @MaxLength(80) location?: string;
  // 'loaned' só muda por empréstimo/devolução.
  @IsOptional() @IsIn(['available', 'maintenance', 'lost']) status?: 'available' | 'maintenance' | 'lost';
}

export class ReaderDto {
  @IsString() @IsNotEmpty() @MaxLength(120) name!: string;
  @IsOptional() @IsString() @MaxLength(40) code?: string;
  @Filled('email') @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
  @IsOptional() @IsBoolean() blocked?: boolean;
}
export class UpdateReaderDto extends PartialType(ReaderDto) {}

export class CreateLibraryLoanDto {
  @IsMongoId() copyId!: string;
  @IsMongoId() readerId!: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) dueDate?: string;
}

export class AddMemberDto {
  @IsEmail() email!: string;
  @IsIn(LIBRARY_ROLES) role!: LibraryRole;
}
