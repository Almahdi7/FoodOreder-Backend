import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthUser } from '../common/types';
import { UpdateMeDto, RegisterDto, LoginDto } from './dto/auth.dto';
import { User } from '../users/user.schema';
import { UpdateProfileInput, UsersService } from '../users/users.service';

const SALT_ROUNDS = 10;
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-password-for-timing', SALT_ROUNDS);

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw emailAlreadyInUse();
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    let user: User;
    try {
      user = await this.usersService.create({
        name: dto.name,
        email: dto.email,
        passwordHash,
        phone: dto.phone,
        role: dto.role ?? 'customer',
      });
    } catch (error) {
      if (isEmailDuplicateKey(error)) {
        throw emailAlreadyInUse();
      }
      throw error;
    }

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      await bcrypt.compare(dto.password, DUMMY_PASSWORD_HASH);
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
    if (dto.name === undefined && dto.phone === undefined) {
      throw new BadRequestException({
        message: 'Validation failed',
        details: { body: 'At least one of name or phone is required' },
      });
    }

    const update: UpdateProfileInput = {};
    if (dto.name !== undefined) update.name = dto.name;
    if (dto.phone === '') {
      update.unsetPhone = true;
    } else if (dto.phone !== undefined) {
      update.phone = dto.phone;
    }

    const updated = await this.usersService.updateProfile(user.id, update);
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

function emailAlreadyInUse(): ConflictException {
  return new ConflictException({
    message: 'Email is already in use',
    details: { email: 'Already registered' },
  });
}

function isEmailDuplicateKey(error: unknown): boolean {
  if (!isRecord(error) || error.code !== 11000) return false;
  return hasKey(error.keyPattern, 'email') || hasKey(error.keyValue, 'email');
}

function hasKey(value: unknown, key: string): boolean {
  return isRecord(value) && key in value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
