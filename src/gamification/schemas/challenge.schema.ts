import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type ChallengeDocument = Challenge & Document;

export type ChallengeType = 'daily' | 'weekly' | 'monthly';
export type ChallengeMetric =
    | 'pagesRead'
    | 'booksCompleted'
    | 'booksAdded'
    | 'friendsAdded'
    | 'loansCompleted';

@Schema({ timestamps: true, collection: 'challenges' })
export class Challenge {
    @Prop({ required: true, unique: true })
    code!: string;

    @Prop({ required: true })
    title!: string;

    @Prop({ required: true })
    description!: string;

    @Prop({ enum: ['daily', 'weekly', 'monthly'], required: true })
    type!: ChallengeType;

    @Prop({
        enum: ['pagesRead', 'booksCompleted', 'booksAdded', 'friendsAdded', 'loansCompleted'],
        required: true,
    })
    metric!: ChallengeMetric;

    @Prop({ required: true })
    goal!: number;

    @Prop({ default: 0 })
    rewardXp!: number;

    @Prop({ default: true })
    active!: boolean;

    @Prop({ type: Date, required: true })
    startsAt!: Date;

    @Prop({ type: Date, required: true })
    endsAt!: Date;
}

export const ChallengeSchema = SchemaFactory.createForClass(Challenge);