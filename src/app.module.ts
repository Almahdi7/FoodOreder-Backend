import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { AddressesModule } from './addresses/addresses.module';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { CommonModule } from './common/common.module';
import { toJsonPlugin } from './common/to-json.plugin';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { OrdersModule } from './orders/orders.module';
import { ProductsModule } from './products/products.module';
import { RestaurantsModule } from './restaurants/restaurants.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
        retryAttempts: 2,
        retryDelay: 1000,
        serverSelectionTimeoutMS: 5000,
        connectionErrorFactory: () => new Error('Database connection failed'),
        onConnectionCreate: (connection: Connection) => {
          connection.plugin(toJsonPlugin);
        },
      }),
    }),
    CommonModule,
    HealthModule,
    UsersModule,
    AuthModule,
    RestaurantsModule,
    CategoriesModule,
    ProductsModule,
    AddressesModule,
    OrdersModule,
  ],
})
export class AppModule {}
