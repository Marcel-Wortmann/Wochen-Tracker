import 'dotenv/config';

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: [
      'http://localhost:4200',
      'http://localhost:7001',
      'http://192.168.178.86:4200',
    ],
  });
  await app.listen(process.env.PORT || 3000, '0.0.0.0');
}
bootstrap();
