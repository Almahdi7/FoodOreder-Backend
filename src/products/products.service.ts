import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { Paginated, paginate } from '../common/pagination/pagination.dto';
import { Product } from './product.schema';
import { CreateProductDto, ListProductsQueryDto, UpdateProductDto } from './dto/product.dto';
import { Category } from '../categories/category.schema';
import { Restaurant } from '../restaurants/restaurant.schema';

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectModel(Category.name) private readonly categoryModel: Model<Category>,
    @InjectModel(Restaurant.name) private readonly restaurantModel: Model<Restaurant>,
  ) {}

  async findById(id: string): Promise<Product> {
    const product = await this.productModel.findById(id).exec();
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async listByRestaurant(
    restaurantId: string,
    query: ListProductsQueryDto,
  ): Promise<Paginated<Product>> {
    const restaurant = await this.restaurantModel.findById(restaurantId).exec();
    if (!restaurant) throw new NotFoundException('Restaurant not found');

    const filter: FilterQuery<Product> = {
      restaurantId: new Types.ObjectId(restaurantId),
    };
    if (query.search) {
      filter.name = { $regex: escapeRegex(query.search), $options: 'i' };
    }
    if (query.categoryId) {
      filter.categoryId = new Types.ObjectId(query.categoryId);
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const [docs, total] = await Promise.all([
      this.productModel
        .find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments(filter).exec(),
    ]);
    return paginate(docs, total, page, limit);
  }

  async create(ownerId: string, dto: CreateProductDto): Promise<Product> {
    const restaurant = await this.ownerRestaurant(ownerId);
    const category = await this.categoryModel.findById(dto.categoryId).exec();
    if (!category || category.restaurantId.toString() !== restaurant._id.toString()) {
      throw new BadRequestException('Category does not belong to your restaurant');
    }
    const product = new this.productModel({
      name: dto.name,
      description: dto.description,
      price: round2(dto.price),
      image: dto.image,
      isAvailable: dto.isAvailable ?? true,
      restaurantId: restaurant._id,
      categoryId: category._id,
    });
    return product.save();
  }

  async update(id: string, ownerId: string, dto: UpdateProductDto): Promise<Product> {
    const product = await this.findOwned(id, ownerId);
    if (dto.categoryId !== undefined) {
      const restaurant = await this.restaurantModel
        .findOne({ ownerId: new Types.ObjectId(ownerId) })
        .exec();
      const category = await this.categoryModel.findById(dto.categoryId).exec();
      if (
        !restaurant ||
        !category ||
        category.restaurantId.toString() !== restaurant._id.toString()
      ) {
        throw new BadRequestException('Category does not belong to your restaurant');
      }
      product.categoryId = category._id;
    }
    if (dto.name !== undefined) product.name = dto.name;
    if (dto.description !== undefined) product.description = dto.description;
    if (dto.price !== undefined) product.price = round2(dto.price);
    if (dto.image !== undefined) product.image = dto.image;
    if (dto.isAvailable !== undefined) product.isAvailable = dto.isAvailable;
    return product.save();
  }

  async remove(id: string, ownerId: string): Promise<void> {
    const product = await this.findOwned(id, ownerId);
    await product.deleteOne();
  }

  private async findOwned(id: string, ownerId: string): Promise<Product> {
    const product = await this.findById(id);
    const restaurant = await this.restaurantModel
      .findById(product.restaurantId)
      .exec();
    if (!restaurant || restaurant.ownerId.toString() !== ownerId) {
      throw new ForbiddenException('You do not own this product');
    }
    return product;
  }

  private async ownerRestaurant(ownerId: string): Promise<Restaurant> {
    const restaurant = await this.restaurantModel
      .findOne({ ownerId: new Types.ObjectId(ownerId) })
      .exec();
    if (!restaurant) throw new NotFoundException('Owner has no restaurant');
    return restaurant;
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
