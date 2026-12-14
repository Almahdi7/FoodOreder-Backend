import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateAddressDto {
  @ApiPropertyOptional({ example: 'Home' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  label?: string;

  @ApiProperty({ example: 'Amman' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city: string;

  @ApiProperty({ example: 'King Abdullah St' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  street: string;

  @ApiPropertyOptional({ example: 'Building 5, floor 2' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  details?: string;
}

export class UpdateAddressDto extends PartialType(CreateAddressDto) {}
