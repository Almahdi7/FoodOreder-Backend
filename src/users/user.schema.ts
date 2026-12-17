import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { objectIdToString, Role } from '../common/types';

@Schema({ timestamps: true })
export class User extends Document {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true })
  email: string;

  @Prop({ select: false })
  passwordHash: string;

  @Prop()
  phone?: string;

  @Prop({ type: String, enum: ['customer', 'owner', 'admin'], default: 'customer' })
  role: Role;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Global serialization: string "id", no _id / __v
UserSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc: unknown, ret: unknown) => {
    const result = ret as Record<string, unknown>;
    result.id = objectIdToString(result._id);
    delete result._id;
    return result;
  },
});
