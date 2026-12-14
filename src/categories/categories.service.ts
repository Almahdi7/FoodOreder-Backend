import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Category } from './category.schema';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { Product } from '../products/product.schema';
import { Restaurant } from '../restaurants/restaurant.schema';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name) private readonly categoryModel: Model<Category>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectModel(Restaurant.name) private readonly restaurantModel: Model<Restaurant>,
  ) {}

  async listByRestaurant(restaurantId: string): Promise<Category[]> {
    const restaurant = await this.restaurantModel.findById(restaurantId).exec();
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    return this.categoryModel
      .find({ restaurantId: new Types.ObjectId(restaurantId) })
      .sort({ name: 1 })
      .exec();
  }

  async create(ownerId: string, dto: CreateCategoryDto): Promise<Category> {
    const restaurant = await this.restaurantModel
      .findOne({ ownerId: new Types.ObjectId(ownerId) })
      .exec();
    if (!restaurant) {
      throw new NotFoundException('Owner has no restaurant');
    }
    const category = new this.categoryModel({
      name: dto.name,
      restaurantId: restaurant._id,
    });
    return category.save();
  }

  async update(id: string, ownerId: string, dto: UpdateCategoryDto): Promise<Category> {
    const category = await this.findOwned(id, ownerId);
    if (dto.name !== undefined) category.name = dto.name;
    return category.save();
  }

  async remove(id: string, ownerId: string): Promise<void> {
    const category = await this.findOwned(id, ownerId);
    const productCount = await this.productModel
      .countDocuments({ categoryId: category._id })
      .exec();
    if (productCount > 0) {
      throw new ConflictException('Category still has products');
    }
    await category.deleteOne();
  }

  private async findOwned(id: string, ownerId: string): Promise<Category> {
    const category = await this.categoryModel.findById(id).exec();
    if (!category) throw new NotFoundException('Category not found');
    const restaurant = await this.restaurantModel
      .findById(category.restaurantId)
      .exec();
    if (!restaurant || restaurant.ownerId.toString() !== ownerId) {
      throw new ForbiddenException('You do not own this category');
    }
    return category;
  }
}
