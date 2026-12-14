import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthUser } from '../common/types';
import { UpdateMeDto, RegisterDto, LoginDto } from './dto/auth.dto';
import { User } from '../users/user.schema';
import { UsersService } from '../users/users.service';

const SALT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email is already in use');
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const user = await this.usersService.create({
      name: dto.name,
      email: dto.email,
      passwordHash,
      phone: dto.phone,
      role: dto.role ?? 'customer',
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const matches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.buildAuthResponse(user);
  }

  async me(user: AuthUser) {
    const full = await this.usersService.findById(user.id);
    if (!full) {
      throw new UnauthorizedException('User no longer exists');
    }
    return this.toSafeUser(full);
  }

  async updateMe(user: AuthUser, dto: UpdateMeDto) {
    const updated = await this.usersService.updateProfile(user.id, {
      name: dto.name,
      phone: dto.phone,
    });
    return this.toSafeUser(updated);
  }

  private buildAuthResponse(user: User) {
    return {
      user: this.toSafeUser(user),
      token: this.jwtService.sign({ sub: user.id }),
    };
  }

  /** Strip passwordHash and _id; return contract-shaped User. */
  private toSafeUser(user: User) {
    const obj = user.toObject ? user.toObject() : (user as unknown as Record<string, unknown>);
    const safe: Record<string, unknown> = {
      id: user.id ?? (obj._id as { toString(): string }).toString(),
      name: obj.name,
      email: obj.email,
      role: obj.role,
      createdAt: (obj.createdAt as Date)?.toISOString?.() ?? obj.createdAt,
    };
    if (obj.phone !== undefined) safe.phone = obj.phone;
    return safe;
  }
}
