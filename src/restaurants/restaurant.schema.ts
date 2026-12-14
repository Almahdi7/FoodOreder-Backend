import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Restaurant extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerId: Types.ObjectId;

  @Prop({ required: true })
  name: string;

  @Prop()
  description?: string;

  @Prop()
  cuisine?: string;

  @Prop()
  logo?: string;

  @Prop({ required: true })
  address: string;

  @Prop()
  phone?: string;

  @Prop({ default: true })
  isOpen: boolean;
}

export const RestaurantSchema = SchemaFactory.createForClass(Restaurant);

RestaurantSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc: any, ret: any) => {
    ret.id = ret._id.toString();
    ret.ownerId = ret.ownerId?.toString?.() ?? ret.ownerId;
    delete ret._id;
    return ret;
  },
});
