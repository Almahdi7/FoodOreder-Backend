import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { objectIdToString, OrderStatus, PaymentMethod } from '../common/types';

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

@Schema({ _id: false })
export class OrderDeliveryAddress {
  @Prop()
  label?: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  street: string;

  @Prop()
  details?: string;
}

export const OrderDeliveryAddressSchema = SchemaFactory.createForClass(OrderDeliveryAddress);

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

  @Prop()
  customerName?: string;

  @Prop()
  customerPhone?: string;

  @Prop({ type: OrderDeliveryAddressSchema })
  deliveryAddress?: OrderDeliveryAddress;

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
  transform: (_doc: unknown, ret: unknown) => {
    const result = ret as Record<string, unknown>;
    result.id = objectIdToString(result._id);
    result.userId = objectIdToString(result.userId);
    result.restaurantId = objectIdToString(result.restaurantId);
    result.addressId = objectIdToString(result.addressId);
    if (Array.isArray(result.items)) {
      const items = result.items as unknown[];
      result.items = items.map((item) => {
        if (typeof item !== 'object' || item === null) return item;
        const { _id, ...rest } = item as Record<string, unknown>;
        return { id: objectIdToString(_id), ...rest };
      });
    }
    const deliveryAddress = result.deliveryAddress;
    if (typeof deliveryAddress === 'object' && deliveryAddress !== null) {
      const address = deliveryAddress as Record<string, unknown>;
      delete address._id;
      if (address.label === '') delete address.label;
      if (address.details === '') delete address.details;
    }
    delete result._id;
    return result;
  },
});
