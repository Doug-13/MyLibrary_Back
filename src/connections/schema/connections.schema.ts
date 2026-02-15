import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ConnectionDocument = Connections & Document;

@Schema({ timestamps: true })
export class Connections {
  @Prop({ type: Types.ObjectId, ref: 'Users', required: true })
  follower!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true })
  following!: Types.ObjectId;

  @Prop({ default: Date.now })
  connectionDate!: Date;
}

export const ConnectionsSchema = SchemaFactory.createForClass(Connections);

// ✅ índices (fora da classe)
ConnectionsSchema.index({ follower: 1 });
ConnectionsSchema.index({ following: 1 });
ConnectionsSchema.index({ follower: 1, following: 1 }, { unique: true });
