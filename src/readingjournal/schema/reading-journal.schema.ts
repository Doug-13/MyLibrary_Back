import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ReadingJournalDocument = ReadingJournal & Document;

export type EntryType = 'comment' | 'highlight' | 'scribble' | 'memory';
export type Visibility = 'public' | 'private';

@Schema({ timestamps: true })
export class ReadingJournal {
  /** Referência ao livro */
  @Prop({ type: Types.ObjectId, ref: 'Book', required: true, index: true })
  bookId!: Types.ObjectId;

  /** Dono da entrada (owner do livro / usuário logado) */
  @Prop({ type: String, required: true, index: true })
  userId!: string;

  /** Tipo da entrada */
  @Prop({
    type: String,
    enum: ['comment', 'highlight', 'scribble', 'memory'],
    required: true,
  })
  type!: EntryType;

  /** Visibilidade: pública (visível a amigos) ou privada (só o dono vê) */
  @Prop({
    type: String,
    enum: ['public', 'private'],
    default: 'public',
  })
  visibility!: Visibility;

  /** Conteúdo textual da entrada */
  @Prop({ type: String, required: true, trim: true, maxlength: 4000 })
  content!: string;

  /** Página do livro referenciada (opcional) */
  @Prop({ type: Number, min: 1, default: null })
  page!: number | null;
}

export const ReadingJournalSchema = SchemaFactory.createForClass(ReadingJournal);

// Índice composto para buscas rápidas por livro + usuário
ReadingJournalSchema.index({ bookId: 1, userId: 1 });