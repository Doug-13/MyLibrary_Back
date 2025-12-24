import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type BookDocument = Book & Document;

@Schema({ timestamps: true })
export class Book {
  @Prop({ required: true, unique: true })
  book_id!: string;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  author!: string;

  @Prop()
  isbn!: string;

  @Prop()
  publisher!: string;

  @Prop()
  publishedDate!: string;

  // ✅ PRATELEIRA (NOVA)
  @Prop({ default: 'Outros' })
  prateleira!: string;

  @Prop()
  genre!: string;

  @Prop()
  description!: string;

  @Prop({ enum: ['lido', 'não lido', 'lendo'], default: 'não lido' })
  status!: string;

  @Prop({ type: Number, min: 1, max: 5 })
  rating!: number;

  @Prop()
  owner_id!: string;

  @Prop({ enum: ['public', 'private'], default: 'private' })
  visibility!: string;

  @Prop()
  image_url!: string;

  @Prop()
  page_count!: number;

  @Prop()
  language!: string;

  @Prop()
  edition!: string;

  @Prop()
  currentPage?: number;

  @Prop({ type: [String], default: [] })
  categories!: string[];
}

export const BookSchema = SchemaFactory.createForClass(Book);
