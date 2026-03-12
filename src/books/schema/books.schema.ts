// src/books/schema/books.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type BookDocument = Book & Document;
export type BookFormat = 'physical' | 'pdf';

@Schema({ timestamps: true })
export class Book {
  // ====== campos atuais (mantém) ======
  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, trim: true })
  author!: string;

  @Prop({ default: 'N/A', trim: true })
  isbn?: string;

  @Prop({ default: 'Desconhecido', trim: true })
  publisher?: string;

  @Prop({ default: 'N/A', trim: true })
  publishedDate?: string;

  @Prop({ default: 'Sem descrição', trim: true })
  description?: string;

  @Prop({ default: '', trim: true })
  image_url?: string;

  @Prop({ default: 0 })
  page_count?: number;

  @Prop({ enum: ['public', 'private'], default: 'private', index: true })
  visibility?: 'public' | 'private';

  @Prop({ enum: ['lido', 'lendo', 'não lido'], default: 'não lido', index: true })
  status?: 'lido' | 'lendo' | 'não lido';

  @Prop({ default: 0 })
  rating?: number;

  @Prop({ default: 0 })
  currentPage?: number;

  @Prop({ default: 'Outros', trim: true, index: true })
  prateleira?: string;

  @Prop({ default: 'Outro', trim: true, index: true })
  genre?: string;

  @Prop({ required: true, index: true })
  owner_id!: string;

  @Prop({ type: Object, default: {} })
  source?: any;

  @Prop({ default: undefined })
  api_average_rating?: number;

  @Prop({ default: undefined })
  api_ratings_count?: number;

  // ====== leitura / progresso ======

  @Prop({ type: Date, default: null })
  readingStartDate?: Date | null;

  @Prop({ type: Date, default: null })
  readingEndDate?: Date | null;

  @Prop({ default: '', trim: true, maxlength: 2000 })
  readingComment?: string;

  @Prop({ default: '', trim: true, maxlength: 5000 })
  review?: string;

  // ====== ✅ formato / pdf ======

  @Prop({ enum: ['physical', 'pdf'], default: 'physical', index: true })
  book_format?: BookFormat;

  @Prop({ default: '', trim: true, maxlength: 2000 })
  notes?: string;

  @Prop({ default: '', trim: true })
  pdf_url?: string;

  @Prop({ default: '', trim: true })
  pdf_name?: string;

  @Prop({ default: undefined })
  pdf_size?: number;

  @Prop({ default: '', trim: true })
  pdf_storage_path?: string;

  // Mantém sua ideia de book_id se já usa no app
  @Prop({ default: '', index: true })
  book_id?: string;
}

export const BookSchema = SchemaFactory.createForClass(Book);

// ✅ garantia extra no Mongo: se format=pdf, exigir pdf_url
BookSchema.pre('validate', function (next) {
  const doc = this as any;

  const format = doc.book_format || 'physical';
  if (format === 'pdf') {
    const hasUrl = typeof doc.pdf_url === 'string' && doc.pdf_url.trim().length > 0;
    if (!hasUrl) return next(new Error('pdf_url é obrigatório quando book_format="pdf".'));
  }

  return next();
});