// Coleções da gestão de bibliotecas reais (escolas, bibliotecas públicas, comunitárias...).
// Ficam separadas de books/loans, que continuam sendo a biblioteca pessoal do app.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const LIBRARY_ROLES = ['admin', 'librarian'] as const;
export type LibraryRole = (typeof LIBRARY_ROLES)[number];

export const COPY_STATUS = ['available', 'loaned', 'maintenance', 'lost'] as const;
export type CopyStatus = (typeof COPY_STATUS)[number];

@Schema({ _id: false })
export class LibrarySettings {
  /** Prazo padrão do empréstimo, em dias. */
  @Prop({ default: 14 }) loanDays!: number;
  @Prop({ default: 3 }) maxLoansPerReader!: number;
  @Prop({ default: 2 }) maxRenewals!: number;
  /** Leitor com livro atrasado não pega outro. */
  @Prop({ default: true }) blockOverdue!: boolean;
}
export const LibrarySettingsSchema = SchemaFactory.createForClass(LibrarySettings);

@Schema({ timestamps: true })
export class Library {
  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ default: '', trim: true }) city!: string;
  @Prop({ default: '', trim: true }) state!: string;
  @Prop({ default: '', trim: true }) address!: string;
  @Prop({ default: '', trim: true }) phone!: string;
  @Prop({ default: '', trim: true }) email!: string;
  /** Mongo _id de quem criou. Não pode ser removido da equipe. */
  @Prop({ required: true, index: true }) createdBy!: string;
  @Prop({ type: LibrarySettingsSchema, default: () => ({}) }) settings!: LibrarySettings;
  /** Sequências usadas para gerar tombo e matrícula. */
  @Prop({ default: 0 }) copySeq!: number;
  @Prop({ default: 0 }) readerSeq!: number;
}
export type LibraryDocument = HydratedDocument<Library>;
export const LibrarySchema = SchemaFactory.createForClass(Library);

@Schema({ timestamps: true })
export class LibraryMember {
  @Prop({ required: true }) libraryId!: string;
  @Prop({ required: true, index: true }) userId!: string;
  @Prop({ type: String, enum: LIBRARY_ROLES, default: 'librarian' }) role!: LibraryRole;
}
export const LibraryMemberSchema = SchemaFactory.createForClass(LibraryMember);
LibraryMemberSchema.index({ libraryId: 1, userId: 1 }, { unique: true });

@Schema({ timestamps: true })
export class LibraryTitle {
  @Prop({ required: true }) libraryId!: string;
  @Prop({ required: true, trim: true }) title!: string;
  @Prop({ default: '', trim: true }) author!: string;
  @Prop({ default: '', trim: true }) isbn!: string;
  @Prop({ default: '', trim: true }) publisher!: string;
  @Prop({ default: '', trim: true }) publishedDate!: string;
  @Prop({ default: '', trim: true }) category!: string;
  @Prop({ default: '', trim: true }) description!: string;
  @Prop({ default: '', trim: true }) image_url!: string;
}
export const LibraryTitleSchema = SchemaFactory.createForClass(LibraryTitle);
LibraryTitleSchema.index({ libraryId: 1, title: 1 });

/** Exemplar físico, identificado pelo tombo (code). */
@Schema({ timestamps: true })
export class LibraryCopy {
  @Prop({ required: true }) libraryId!: string;
  @Prop({ required: true, index: true }) titleId!: string;
  @Prop({ required: true, trim: true }) code!: string;
  @Prop({ default: '', trim: true }) location!: string;
  @Prop({ type: String, enum: COPY_STATUS, default: 'available' }) status!: CopyStatus;
}
export const LibraryCopySchema = SchemaFactory.createForClass(LibraryCopy);
LibraryCopySchema.index({ libraryId: 1, code: 1 }, { unique: true });

@Schema({ timestamps: true })
export class LibraryReader {
  @Prop({ required: true }) libraryId!: string;
  /** Matrícula. */
  @Prop({ required: true, trim: true }) code!: string;
  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ default: '', trim: true }) email!: string;
  @Prop({ default: '', trim: true }) phone!: string;
  @Prop({ default: '', trim: true }) notes!: string;
  @Prop({ default: false }) blocked!: boolean;
}
export const LibraryReaderSchema = SchemaFactory.createForClass(LibraryReader);
LibraryReaderSchema.index({ libraryId: 1, code: 1 }, { unique: true });

/** Datas de empréstimo são dias (AAAA-MM-DD), sem hora, para não mudar com o fuso. */
@Schema({ timestamps: true })
export class LibraryLoan {
  @Prop({ required: true }) libraryId!: string;
  @Prop({ required: true }) copyId!: string;
  @Prop({ required: true, index: true }) titleId!: string;
  @Prop({ required: true, index: true }) readerId!: string;
  // Cópias dos nomes: o histórico continua legível se o cadastro mudar.
  @Prop({ required: true }) bookTitle!: string;
  @Prop({ required: true }) copyCode!: string;
  @Prop({ required: true }) readerName!: string;
  @Prop({ required: true }) loanDate!: string;
  @Prop({ required: true }) dueDate!: string;
  @Prop({ type: String, default: null }) returnedDate!: string | null;
  @Prop({ type: String, enum: ['active', 'returned'], default: 'active' }) status!: 'active' | 'returned';
  @Prop({ default: 0 }) renewals!: number;
  @Prop({ default: '' }) issuedBy!: string;
  @Prop({ default: '' }) receivedBy!: string;
}
export const LibraryLoanSchema = SchemaFactory.createForClass(LibraryLoan);
LibraryLoanSchema.index({ libraryId: 1, status: 1, dueDate: 1 });
// Garantia no banco: um exemplar só pode ter um empréstimo em aberto.
LibraryLoanSchema.index(
  { copyId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
