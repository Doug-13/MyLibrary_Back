import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DeviceTokenDocument } from './schemas/device-token.schema';

@Injectable()
export class PushTokensService {
  constructor(
    @InjectModel('DeviceToken') private readonly tokenModel: Model<DeviceTokenDocument>,
  ) {}

  async upsertToken(user_id: string, token: string, platform: 'android' | 'ios') {
    return this.tokenModel.findOneAndUpdate(
      { token },
      { user_id, token, platform, updated_at: new Date() },
      { upsert: true, new: true }
    );
  }

  async getTokensByUser(user_id: string): Promise<string[]> {
    const docs = await this.tokenModel.find({ user_id }).select('token').lean();
    return docs.map((d) => d.token);
  }

  async removeTokens(tokens: string[]) {
    if (!tokens?.length) return;
    await this.tokenModel.deleteMany({ token: { $in: tokens } });
  }
}
