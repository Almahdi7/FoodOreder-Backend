import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { Paginated, paginate } from '../common/pagination/pagination.dto';
import { Restaurant } from './restaurant.schema';
import { CreateRestaurantDto, ListRestaurantsQueryDto, UpdateRestaurantDto } from './dto/restaurant.dto';

@Injectable()
export class RestaurantsService {
  constructor(
    @InjectModel(Restaurant.name) private readonly restaurantModel: Model<Restaurant>,
  ) {}

  async findAll(query: ListRestaurantsQueryDto): Promise<Paginated<Restaurant>> {
    const filter: FilterQuery<Restaurant> = {};
    if (query.search) {
      filter.name = { $regex: escapeRegex(query.search), $options: 'i' };
    }
    if (query.cuisine) {
      filter.cuisine = { $regex: escapeRegex(query.cuisine), $options: 'i' };
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const [docs, total] = await Promise.all([
      this.restaurantModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.restaurantModel.countDocuments(filter).exec(),
    ]);
    return paginate(docs, total, page, limit);
  }

  async findById(id: string): Promise<Restaurant> {
    const restaurant = await this.restaurantModel.findById(id).exec();
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    return restaurant;
  }

  /** Restaurant owned by the given user, or null. */
  async findByOwner(ownerId: string): Promise<Restaurant | null> {
    return this.restaurantModel.findOne({ ownerId: new Types.ObjectId(ownerId) }).exec();
  }

  async findMine(ownerId: string): Promise<Restaurant> {
    const restaurant = await this.findByOwner(ownerId);
    if (!restaurant) {
      throw new NotFoundException('You have not created a restaurant yet');
    }
    return restaurant;
  }

  async create(ownerId: string, dto: CreateRestaurantDto): Promise<Restaurant> {
    const existing = await this.findByOwner(ownerId);
    if (existing) {
      throw new ConflictException('You already have a restaurant');
    }
    const restaurant = new this.restaurantModel({
      ...dto,
      ownerId: new Types.ObjectId(ownerId),
    });
    if (restaurant.coverImage === '') restaurant.coverImage = undefined;
    try {
      return await restaurant.save();
    } catch (error) {
      if (isOwnerDuplicateKey(error)) {
        throw new ConflictException('You already have a restaurant');
      }
      throw error;
    }
  }

  async update(id: string, ownerId: string, dto: UpdateRestaurantDto): Promise<Restaurant> {
    const restaurant = await this.findById(id);
    this.assertOwner(restaurant, ownerId);
    Object.assign(restaurant, dto);
    if (dto.coverImage === '') restaurant.coverImage = undefined;
    return restaurant.save();
  }

  assertOwner(restaurant: Restaurant, ownerId: string): void {
    if (restaurant.ownerId.toString() !== ownerId) {
      throw new ForbiddenException('You do not own this restaurant');
    }
  }
}

function isOwnerDuplicateKey(error: unknown): boolean {
  if (!isRecord(error) || error.code !== 11000) return false;
  return hasKey(error.keyPattern, 'ownerId') || hasKey(error.keyValue, 'ownerId');
}

function hasKey(value: unknown, key: string): boolean {
  return isRecord(value) && key in value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
