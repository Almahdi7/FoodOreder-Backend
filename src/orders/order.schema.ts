import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { OrderStatus, PaymentMethod } from '../common/types';

@Schema({ _id: true })
export class OrderItem {
  @Prop({ type: Types.ObjectId, required: true })
  productId: Types.ObjectId;

  @Prop({ required: true })
  productName: string;

  @Prop({ required: true, min: 1 })
  quantity: number;

  @Prop({ required: true, min: 0 })
  priceAtOrder: number;
}

export const OrderItemSchema = SchemaFactory.createForClass(OrderItem);

@Schema({ timestamps: true })
export class Order extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Restaurant', required: true, index: true })
  restaurantId: Types.ObjectId;

  @Prop({ required: true })
  restaurantName: string;

  @Prop({ type: Types.ObjectId, ref: 'Address', required: true })
  addressId: Types.ObjectId;

  @Prop({
    type: String,
    enum: ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'],
    default: 'pending',
  })
  status: OrderStatus;

  @Prop({ type: String, enum: ['cash'], required: true })
  paymentMethod: PaymentMethod;

  @Prop({ required: true, min: 0 })
  total: number;

  @Prop()
  notes?: string;

  @Prop({ type: [OrderItemSchema], required: true })
  items: OrderItem[];
}

export const OrderSchema = SchemaFactory.createForClass(Order);

OrderSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc: any, ret: any) => {
    ret.id = ret._id.toString();
    ret.userId = ret.userId?.toString?.() ?? ret.userId;
    ret.restaurantId = ret.restaurantId?.toString?.() ?? ret.restaurantId;
    ret.addressId = ret.addressId?.toString?.() ?? ret.addressId;
    if (Array.isArray(ret.items)) {
      ret.items = ret.items.map((item: Record<string, unknown>) => {
        const { _id, ...rest } = item;
        return { id: _id?.toString?.() ?? _id, ...rest };
      });
    }
    delete ret._id;
    return ret;
  },
});
