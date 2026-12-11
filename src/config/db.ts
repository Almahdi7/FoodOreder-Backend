import mongoose from 'mongoose';
import { env } from './env';

export async function connectDB(): Promise<void> {
  try {
    await mongoose.connect(env.MONGODB_URI);
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
  } catch {
    console.error('Could not connect to MongoDB. Check MONGODB_URI in .env.');
    process.exit(1);
  }
}
