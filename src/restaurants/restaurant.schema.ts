import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { objectIdToString } from '../common/types';

@Schema({ timestamps: true })
export class Restaurant extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  ownerId: Types.ObjectId;

  @Prop({ required: true })
  name: string;

  @Prop()
  description?: string;

  @Prop()
  cuisine?: string;

  @Prop()
  logo?: string;

  @Prop()
  coverImage?: string;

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
  transform: (_doc: unknown, ret: unknown) => {
    const result = ret as Record<string, unknown>;
    result.id = objectIdToString(result._id);
    result.ownerId = objectIdToString(result.ownerId);
    delete result._id;
    return result;
  },
});
