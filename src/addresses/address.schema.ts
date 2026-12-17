import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { objectIdToString } from '../common/types';

@Schema({ timestamps: true })
export class Address extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop()
  label?: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  street: string;

  @Prop()
  details?: string;
}

export const AddressSchema = SchemaFactory.createForClass(Address);

AddressSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc: unknown, ret: unknown) => {
    const result = ret as Record<string, unknown>;
    result.id = objectIdToString(result._id);
    result.userId = objectIdToString(result.userId);
    delete result._id;
    return result;
  },
});
