import { existsSync } from 'node:fs';
import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { EnvValidationError, validateEnv } from './config/env.validation';

async function createApp() {
  try {
    return await NestFactory.create(AppModule, {
      abortOnError: false,
      logger: false,
    });
  } catch (error) {
    if (error instanceof EnvValidationError) {
      console.error(error.variableNames.join('\n'));
      process.exit(1);
    }
    if (error instanceof Error && error.message === 'Database connection failed') {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}

async function bootstrap() {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }
  try {
    validateEnv(process.env as Record<string, unknown>);
  } catch (error) {
    if (error instanceof EnvValidationError) {
      console.error(error.variableNames.join('\n'));
      process.exit(1);
    }
    throw error;
  }

  const app = await createApp();
  const config = app.get(ConfigService);

  app.use(helmet());
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors: ValidationError[]) => {
        throw new BadRequestException({
          message: 'Validation failed',
          details: validationDetails(errors),
        });
      },
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableCors({ origin: config.getOrThrow<string>('CLIENT_ORIGIN') });

  if (config.getOrThrow<string>('NODE_ENV') !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Food Delivery API')
      .setDescription('Food delivery backend API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = Number(config.getOrThrow<string>('PORT'));
  await app.listen(port);
  console.log(`API listening on http://localhost:${port}/api/v1`);
  if (config.getOrThrow<string>('NODE_ENV') !== 'production') {
    console.log(`Swagger docs on http://localhost:${port}/api/docs`);
  }
}

function validationDetails(
  errors: ValidationError[],
  prefix = '',
): Record<string, string> {
  const details: Record<string, string> = {};
  for (const error of errors) {
    const field = prefix ? `${prefix}.${error.property}` : error.property;
    const message = error.constraints
      ? Object.values(error.constraints)[0]
      : undefined;
    if (message) details[field] = message;
    if (error.children?.length) {
      Object.assign(details, validationDetails(error.children, field));
    }
  }
  return details;
}

bootstrap();
