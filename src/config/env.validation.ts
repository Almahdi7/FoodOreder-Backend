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

const NODE_ENV_DEFAULT = 'development';

function normalizeNodeEnv(value: unknown): string {
  if (value === undefined || value === null) return NODE_ENV_DEFAULT;
  const trimmed = String(value).trim();
  return trimmed === '' ? NODE_ENV_DEFAULT : trimmed;
}

export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const nodeEnv = normalizeNodeEnv(config.NODE_ENV);
  const normalized = { ...config, NODE_ENV: nodeEnv };
  process.env.NODE_ENV = nodeEnv;
  const validated = plainToInstance(EnvironmentVariables, normalized, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    throw new EnvValidationError(errors.map((error) => error.property));
  }
  return normalized;
}
