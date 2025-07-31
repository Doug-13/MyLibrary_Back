import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type LoanDocument = Loan & Document;

@Schema({ timestamps: true })
export class Loan {
  @Prop({ required: true })
  idBook!: string;

  @Prop({ required: true })
  borrowerName!: string;

  @Prop({ required: true })
  loanDate!: Date;

  @Prop({ required: true })
  returnDate!: Date;

  @Prop({ required: true, enum: ['Pendente', 'Devolvido'], default: 'Pendente' })
  status!: string;
}

export const LoanSchema = SchemaFactory.createForClass(Loan);
