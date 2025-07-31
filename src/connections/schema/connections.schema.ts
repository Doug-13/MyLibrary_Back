import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

// Define o tipo do documento
export type ConnectionDocument = Connections & Document;

@Schema({ timestamps: true }) // inclui createdAt e updatedAt automaticamente
export class Connections {
  @Prop({ type: Types.ObjectId, ref: 'Users', required: true })
  follower!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true })
  following!: Types.ObjectId;

  @Prop({ default: Date.now })
  connectionDate!: Date;
}

export const ConnectionsSchema = SchemaFactory.createForClass(Connections);
