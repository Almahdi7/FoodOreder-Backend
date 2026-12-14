import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../common/types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  CreateProductDto,
  ListProductsQueryDto,
  UpdateProductDto,
} from './dto/product.dto';
import { ProductsService } from './products.service';

@ApiTags('products')
@Controller()
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('restaurants/:restaurantId/products')
  listByRestaurant(
    @Param('restaurantId') restaurantId: string,
    @Query() query: ListProductsQueryDto,
  ) {
    return this.productsService.listByRestaurant(restaurantId, query);
  }

  @Get('products/:id')
  findById(@Param('id') id: string) {
    return this.productsService.findById(id);
  }

  @Post('products')
  @ApiBearerAuth()
  @Roles('owner')
  @UseGuards(JwtAuthGuard, RolesGuard)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProductDto) {
    return this.productsService.create(user.id, dto);
  }

  @Patch('products/:id')
  @ApiBearerAuth()
  @Roles('owner')
  @UseGuards(JwtAuthGuard, RolesGuard)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, user.id, dto);
  }

  @Delete('products/:id')
  @ApiBearerAuth()
  @Roles('owner')
  @UseGuards(JwtAuthGuard, RolesGuard)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.productsService.remove(id, user.id);
  }
}
