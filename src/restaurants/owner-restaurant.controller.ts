import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../common/types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { RestaurantsService } from './restaurants.service';

@ApiTags('owner')
@ApiBearerAuth()
@Controller('owner')
export class OwnerRestaurantController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get('restaurant')
  @Roles('owner')
  @UseGuards(JwtAuthGuard, RolesGuard)
  findMine(@CurrentUser() user: AuthUser) {
    return this.restaurantsService.findMine(user.id);
  }
}
