import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, { cors: false });

  const config = app.get(ConfigService);
  const origins = config.get('corsOrigins');

  app.setGlobalPrefix('api');
  app.enableCors({
    origin: origins === '*' ? true : (origins as string[]),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true }),
  );

  const port = config.get<number>('port') ?? 3000;
  await app.listen(port, '0.0.0.0');
  logger.log(`YourVoice gateway listening on http://0.0.0.0:${port}`);
}

void bootstrap();
