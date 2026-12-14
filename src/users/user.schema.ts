import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { Role } from '../common/types';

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
  transform: (_doc: any, ret: any) => {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  },
});
