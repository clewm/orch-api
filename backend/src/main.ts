import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true });
  const port = Number(process.env.PORT || 3000);
  await app.listen(port, '127.0.0.1');
  // eslint-disable-next-line no-console
  console.log(`[AI-Gateway] listening on http://127.0.0.1:${port}`);
}
bootstrap();
