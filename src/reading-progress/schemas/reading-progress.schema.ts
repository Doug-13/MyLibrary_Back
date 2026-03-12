import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type ReadingProgressDocument = ReadingProgress & Document;

@Schema({
  timestamps: true,
  collection: 'reading_progress',
})
export class ReadingProgress {
  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true, index: true })
  bookId!: string;

  @Prop({ required: true, min: 0 })
  previousPage!: number;

  @Prop({ required: true, min: 0 })
  currentPage!: number;

  @Prop({ required: true, min: 0 })
  pagesRead!: number;

  @Prop({ type: Date, required: true, index: true })
  readAt!: Date;

  @Prop({ default: '', trim: true })
  note?: string;
}

export const ReadingProgressSchema =
  SchemaFactory.createForClass(ReadingProgress);