import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema()
export class Loan {
  @Prop({ required: true })
  idBook: string;

  @Prop({ required: true })
  borrowerName: string;

  @Prop({ required: true })
  loanDate: Date;

  @Prop({ required: true })
  returnDate: Date;

  @Prop({ required: true, default: 'Pendente' })
  status: string;
}

export type LoanDocument = Loan & Document;
export const LoanSchema = SchemaFactory.createForClass(Loan);
