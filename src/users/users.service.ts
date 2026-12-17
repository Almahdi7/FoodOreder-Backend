import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, UpdateQuery } from 'mongoose';
import { Role } from '../common/types';
import { User } from './user.schema';

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  phone?: string;
  role: Role;
}

export interface UpdateProfileInput {
  name?: string;
  phone?: string;
  unsetPhone?: boolean;
}

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly userModel: Model<User>) {}

  async create(input: CreateUserInput): Promise<User> {
    const user = new this.userModel(input);
    return user.save();
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userModel.findOne({ email }).select('+passwordHash').exec();
  }

  async findById(id: string): Promise<User | null> {
    return this.userModel.findById(id).exec();
  }

  async updateProfile(id: string, data: UpdateProfileInput): Promise<User> {
    const update: UpdateQuery<User> = {};
    if (data.name !== undefined) update.name = data.name;
    if (data.unsetPhone) {
      update.$unset = { phone: '' };
    } else if (data.phone !== undefined) {
      update.phone = data.phone;
    }
    const user = await this.userModel.findByIdAndUpdate(id, update, { new: true }).exec();
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
