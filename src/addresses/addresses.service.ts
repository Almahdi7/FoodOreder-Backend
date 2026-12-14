import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Address } from './address.schema';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';

@Injectable()
export class AddressesService {
  constructor(
    @InjectModel(Address.name) private readonly addressModel: Model<Address>,
  ) {}

  async listByUser(userId: string): Promise<Address[]> {
    return this.addressModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  async create(userId: string, dto: CreateAddressDto): Promise<Address> {
    const address = new this.addressModel({
      ...dto,
      userId: new Types.ObjectId(userId),
    });
    return address.save();
  }

  async update(id: string, userId: string, dto: UpdateAddressDto): Promise<Address> {
    const address = await this.findOwned(id, userId);
    Object.assign(address, dto);
    return address.save();
  }

  async remove(id: string, userId: string): Promise<void> {
    const address = await this.findOwned(id, userId);
    await address.deleteOne();
  }

  private async findOwned(id: string, userId: string): Promise<Address> {
    const address = await this.addressModel.findById(id).exec();
    if (!address || address.userId.toString() !== userId) {
      // 404 rather than 403 so we don't leak existence of other users' addresses
      throw new NotFoundException('Address not found');
    }
    return address;
  }
}
