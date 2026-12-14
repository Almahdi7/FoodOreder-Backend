import {
  Body,
  Controller,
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
  CreateOrderDto,
  ListOrdersQueryDto,
} from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @Roles('customer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.ordersService.create(user, dto);
  }

  @Get()
  @Roles('customer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  listMine(@CurrentUser() user: AuthUser, @Query() query: ListOrdersQueryDto) {
    return this.ordersService.listMine(user, query);
  }

  @Get(':id')
  @Roles('customer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  findMine(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ordersService.findMine(user, id);
  }

  @Patch(':id/cancel')
  @Roles('customer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  cancelMine(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ordersService.cancelMine(user, id);
  }
}
