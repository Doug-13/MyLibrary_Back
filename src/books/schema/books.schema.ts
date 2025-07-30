import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export interface BookDocument extends Document {
  book_id: string;
  title: string;
  author: string;
  isbn: string;
  publisher: string;
  publishedDate: string;
  genre: string;
  description: string;
  status: string;
  rating: string;
  owner_id: string;
  visibility: string;
  image_url: string;
  page_count: string;
  language: string;
  edition: string;
  currentPage?: number;  // Adicionado campo currentPage
  categories: string[];
}

@Schema({ timestamps: true })
export class Book {
  @Prop({ required: true, unique: true })
  book_id: string;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  author: string;

  @Prop()
  isbn: string;

  @Prop()
  publisher: string;

  @Prop()
  publishedDate: string;

  @Prop()  // Alterado para um array de strings para o gênero
  genre: string;

  @Prop()
  description: string;

  @Prop({ enum: ['lido', 'não lido', 'lendo'], default: 'não lido' })
  status: string;

  @Prop({ type: Number, min: 1, max: 5 })
  rating: string;

  @Prop()
  owner_id: string;

  @Prop({ enum: ['public', 'private'], default: 'private' })
  visibility: string;

  @Prop()
  image_url: string;

  @Prop()
  page_count: number;

  @Prop()
  language: string;

  @Prop()
  edition: string;

  @Prop()
  currentPage: number;  // Adicionado campo currentPage

  @Prop()
  categories: string[];  // Adicionado campo currentPage
}

export const BookSchema = SchemaFactory.createForClass(Book);
