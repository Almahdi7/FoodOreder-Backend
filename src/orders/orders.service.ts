import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { Paginated, paginate } from '../common/pagination/pagination.dto';
import { AuthUser, OrderStatus } from '../common/types';
import { Address } from '../addresses/address.schema';
import { Product } from '../products/product.schema';
import { Restaurant } from '../restaurants/restaurant.schema';
import { CreateOrderDto, ListOrdersQueryDto, UpdateOrderStatusDto } from './dto/order.dto';
import { Order } from './order.schema';

/** Allowed status transitions per the API contract (section 3.7). */
const OWNER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    @InjectModel(Restaurant.name) private readonly restaurantModel: Model<Restaurant>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectModel(Address.name) private readonly addressModel: Model<Address>,
  ) {}

  async create(user: AuthUser, dto: CreateOrderDto): Promise<Order> {
    // 1. Restaurant exists and is open
    const restaurant = await this.restaurantModel.findById(dto.restaurantId).exec();
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    if (!restaurant.isOpen) {
      throw new BadRequestException('Restaurant is currently closed');
    }

    // 5. Address belongs to the logged-in customer
    const address = await this.addressModel.findById(dto.addressId).exec();
    if (!address || address.userId.toString() !== user.id) {
      throw new BadRequestException('Address does not belong to you');
    }

    // 6. items not empty is enforced by DTO; fetch products
    const seenProductIds = new Set<string>();
    for (const item of dto.items) {
      if (seenProductIds.has(item.productId)) {
        throw new BadRequestException({
          message: 'Validation failed',
          details: { items: `Duplicate productId ${item.productId}` },
        });
      }
      seenProductIds.add(item.productId);
    }

    const productIds = dto.items.map((i) => new Types.ObjectId(i.productId));
    const products = await this.productModel
      .find({ _id: { $in: productIds } })
      .exec();
    const productById = new Map(products.map((p) => [p._id.toString(), p]));

    // 2-4. Validate every item: exists, same restaurant, available
    const items = dto.items.map((item) => {
      const product = productById.get(item.productId);
      if (!product) {
        throw new BadRequestException(`Product ${item.productId} not found`);
      }
      if (product.restaurantId.toString() !== restaurant._id.toString()) {
        throw new BadRequestException(
          'All items must belong to the same restaurant',
        );
      }
      if (!product.isAvailable) {
        throw new BadRequestException(`Product "${product.name}" is not available`);
      }
      return {
        productId: product._id,
        productName: product.name,
        quantity: item.quantity,
        priceAtOrder: product.price,
      };
    });

    // Server computes the total
    const total = round2(
      items.reduce((sum, i) => sum + i.priceAtOrder * i.quantity, 0),
    );

    const deliveryAddress = {
      ...(address.label ? { label: address.label } : {}),
      city: address.city,
      street: address.street,
      ...(address.details ? { details: address.details } : {}),
    };

    const order = new this.orderModel({
      userId: new Types.ObjectId(user.id),
      restaurantId: restaurant._id,
      restaurantName: restaurant.name,
      addressId: address._id,
      customerName: user.name,
      ...(user.phone ? { customerPhone: user.phone } : {}),
      deliveryAddress,
      status: 'pending',
      paymentMethod: dto.paymentMethod,
      total,
      notes: dto.notes,
      items,
    });
    return order.save();
  }

  async listMine(user: AuthUser, query: ListOrdersQueryDto): Promise<Paginated<Order>> {
    const filter: FilterQuery<Order> = { userId: new Types.ObjectId(user.id) };
    if (query.status) filter.status = query.status;
    return this.paginate(filter, query);
  }

  async findMine(user: AuthUser, id: string): Promise<Order> {
    const order = await this.orderModel
      .findOne({ _id: id, userId: new Types.ObjectId(user.id) })
      .exec();
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async cancelMine(user: AuthUser, id: string): Promise<Order> {
    const order = await this.findMine(user, id);
    if (order.status !== 'pending') {
      throw new BadRequestException('Only pending orders can be cancelled');
    }
    order.status = 'cancelled';
    return order.save();
  }

  async listForOwner(ownerId: string, query: ListOrdersQueryDto): Promise<Paginated<Order>> {
    const restaurant = await this.ownerRestaurant(ownerId);
    const filter: FilterQuery<Order> = { restaurantId: restaurant._id };
    if (query.status) filter.status = query.status;
    return this.paginate(filter, query);
  }

  async findForOwner(ownerId: string, id: string): Promise<Order> {
    const order = await this.orderModel.findById(id).exec();
    if (!order) throw new NotFoundException('Order not found');
    this.assertRestaurantOwner(order, ownerId);
    return order;
  }

  async updateStatusForOwner(
    ownerId: string,
    id: string,
    dto: UpdateOrderStatusDto,
  ): Promise<Order> {
    const order = await this.findForOwner(ownerId, id);
    const allowed = OWNER_TRANSITIONS[order.status];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot change order status from "${order.status}" to "${dto.status}"`,
      );
    }
    order.status = dto.status;
    return order.save();
  }

  /** Owner may also cancel (handled via updateStatus with status=cancelled). */

  private async paginate(
    filter: FilterQuery<Order>,
    query: ListOrdersQueryDto,
  ): Promise<Paginated<Order>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const [docs, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.orderModel.countDocuments(filter).exec(),
    ]);
    return paginate(docs, total, page, limit);
  }

  private async ownerRestaurant(ownerId: string): Promise<Restaurant> {
    const restaurant = await this.restaurantModel
      .findOne({ ownerId: new Types.ObjectId(ownerId) })
      .exec();
    if (!restaurant) throw new NotFoundException('Owner has no restaurant');
    return restaurant;
  }

  private async assertRestaurantOwner(order: Order, ownerId: string): Promise<void> {
    const restaurant = await this.restaurantModel.findById(order.restaurantId).exec();
    if (!restaurant || restaurant.ownerId.toString() !== ownerId) {
      throw new ForbiddenException('This order does not belong to your restaurant');
    }
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
