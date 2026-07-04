import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { customAlphabet } from 'nanoid';
import { User, UserDocument, AuthProvider, UserStatus } from './user.schema';

const codeGen = customAlphabet('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 10);

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  private get adminEmail(): string {
    return (process.env.ADMIN_EMAIL || '').toLowerCase();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    if (!email) return null;
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  async findByProviderId(
    provider: AuthProvider,
    providerId: string,
  ): Promise<UserDocument | null> {
    return this.userModel.findOne({ provider, providerId }).exec();
  }

  async findOrCreateFromOAuth(params: {
    provider: AuthProvider;
    providerId: string;
    email: string;
    name?: string;
    avatarUrl?: string;
  }): Promise<UserDocument> {
    const emailLower = (params.email || '').toLowerCase();
    let user =
      (await this.findByProviderId(params.provider, params.providerId)) ||
      (emailLower ? await this.findByEmail(emailLower) : null);

    if (user) {
      // update provider info if changed
      let changed = false;
      if (!user.providerId) {
        user.providerId = params.providerId;
        changed = true;
      }
      if (!user.name && params.name) {
        user.name = params.name;
        changed = true;
      }
      if (!user.avatarUrl && params.avatarUrl) {
        user.avatarUrl = params.avatarUrl;
        changed = true;
      }
      if (emailLower === this.adminEmail && !user.isAdmin) {
        user.isAdmin = true;
        user.status = 'approved';
        if (!user.approvedAt) user.approvedAt = new Date();
        changed = true;
      }
      if (changed) await user.save();
      return user;
    }

    const isAdmin = emailLower === this.adminEmail;
    user = new this.userModel({
      email: emailLower,
      name: params.name || emailLower.split('@')[0],
      avatarUrl: params.avatarUrl,
      provider: params.provider,
      providerId: params.providerId,
      isAdmin,
      status: isAdmin ? 'approved' : 'pending',
      approvedAt: isAdmin ? new Date() : undefined,
      approvedBy: isAdmin ? 'system' : undefined,
      telegramLinkCode: codeGen(),
    });
    return user.save();
  }

  async submitAccessRequest(
    userId: string,
    city: string,
    reason: string,
  ): Promise<UserDocument> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new Error('User not found');
    user.city = city;
    user.reason = reason;
    if (user.status === 'rejected') {
      user.status = 'pending';
    }
    if (!user.telegramLinkCode) user.telegramLinkCode = codeGen();
    return user.save();
  }

  async setStatus(
    userId: string,
    status: UserStatus,
    approvedBy?: string,
  ): Promise<UserDocument | null> {
    const update: any = { status };
    if (status === 'approved') {
      update.approvedAt = new Date();
      if (approvedBy) update.approvedBy = approvedBy;
    }
    return this.userModel
      .findByIdAndUpdate(userId, update, { new: true })
      .exec();
  }

  async linkTelegramByCode(
    code: string,
    chatId: string,
    telegramUsername?: string,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findOneAndUpdate(
        { telegramLinkCode: code },
        { telegramChatId: chatId, telegramUsername },
        { new: true },
      )
      .exec();
  }

  async findAllForAdmin(): Promise<UserDocument[]> {
    return this.userModel.find().sort({ createdAt: -1 }).exec();
  }

  async findPending(): Promise<UserDocument[]> {
    return this.userModel
      .find({ status: 'pending', city: { $exists: true, $ne: null } })
      .sort({ createdAt: -1 })
      .exec();
  }

  async findApprovedForAlerts(): Promise<UserDocument[]> {
    return this.userModel
      .find({
        status: 'approved',
        isAdmin: { $ne: true },
        alertsEnabled: true,
        telegramChatId: { $exists: true, $nin: [null, ''] },
        city: { $exists: true, $nin: [null, ''] },
      })
      .exec();
  }

  async countByStatus(): Promise<{
    pending: number;
    approved: number;
    rejected: number;
    linked: number;
    alertsSent: number;
  }> {
    const [pending, approved, rejected, linked] = await Promise.all([
      this.userModel.countDocuments({
        status: 'pending',
        city: { $exists: true, $ne: null },
      }),
      this.userModel.countDocuments({ status: 'approved', isAdmin: { $ne: true } }),
      this.userModel.countDocuments({ status: 'rejected' }),
      this.userModel.countDocuments({
        telegramChatId: { $exists: true, $nin: [null, ''] },
      }),
    ]);
    return { pending, approved, rejected, linked, alertsSent: 0 };
  }

  async markAlertSent(userId: string) {
    await this.userModel
      .findByIdAndUpdate(userId, { lastAlertAt: new Date() })
      .exec();
  }

  async regenerateLinkCode(userId: string): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(
        userId,
        { telegramLinkCode: codeGen(), telegramChatId: null },
        { new: true },
      )
      .exec();
  }
}
