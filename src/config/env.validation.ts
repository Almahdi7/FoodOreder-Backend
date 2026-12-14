import { plainToInstance } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, Matches, validateSync } from 'class-validator';

class EnvironmentVariables {
  @IsString()
  @IsNotEmpty()
  MONGODB_URI!: string;

  @IsString()
  @IsNotEmpty()
  JWT_SECRET!: string;

  @IsString()
  @Matches(/^\d+$/, { message: 'must contain digits only' })
  PORT!: string;

  @IsString()
  @IsNotEmpty()
  JWT_EXPIRES_IN!: string;

  @IsString()
  @IsNotEmpty()
  CLIENT_ORIGIN!: string;

  @IsIn(['development', 'test', 'production'])
  NODE_ENV!: string;
}

export class EnvValidationError extends Error {
  constructor(readonly variableNames: string[]) {
    super(`Invalid environment variables: ${variableNames.join(', ')}`);
    this.name = 'EnvValidationError';
  }
}

export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    throw new EnvValidationError(errors.map((error) => error.property));
  }
  return config;
}
