import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../common/types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ListOrdersQueryDto, UpdateOrderStatusDto } from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('owner-orders')
@ApiBearerAuth()
@Controller('owner/orders')
export class OwnerOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @Roles('owner')
  @UseGuards(JwtAuthGuard, RolesGuard)
  list(@CurrentUser() user: AuthUser, @Query() query: ListOrdersQueryDto) {
    return this.ordersService.listForOwner(user.id, query);
  }

  @Get(':id')
  @Roles('owner')
  @UseGuards(JwtAuthGuard, RolesGuard)
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ordersService.findForOwner(user.id, id);
  }

  @Patch(':id/status')
  @Roles('owner')
  @UseGuards(JwtAuthGuard, RolesGuard)
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatusForOwner(user.id, id, dto);
  }
}
