import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from './config/config.module';
import { ProvidersModule } from './providers/providers.module';
import { ChatModule } from './chat/chat.module';
import { LogsModule } from './logs/logs.module';
import { AuthMiddleware } from './auth/auth.middleware';
import { HealthModule } from './health/health.module';

@Module({
  imports: [ConfigModule, ProvidersModule, ChatModule, LogsModule, HealthModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Auth only protects the API surface (v1/*). UI/admin endpoints under /admin are open on localhost.
    consumer.apply(AuthMiddleware).forRoutes('v1/*');
  }
}
