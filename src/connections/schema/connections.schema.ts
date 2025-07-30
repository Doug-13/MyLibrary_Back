import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

// Define a classe como documento do Mongoose
@Schema()
export class Connections extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Users', required: true })
  follower: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true })
  following: Types.ObjectId;

  @Prop({ default: Date.now })
  connectionDate: Date;
}

// Cria o schema
export const ConnectionsSchema = SchemaFactory.createForClass(Connections);

// Exporta o tipo de documento
export type ConnectionDocument = Connections & Document;
