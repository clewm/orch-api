import { Module, forwardRef } from '@nestjs/common';
import { HealthService } from './health.service';
import { HealthController } from './health.controller';
import { HealthScheduler } from './health.scheduler';
import { LatencyTrackerService } from './latency-tracker.service';
import { RetryStrategyService } from './retry-strategy.service';
import { ConfigModule } from '../config/config.module';
import { LogsModule } from '../logs/logs.module';

@Module({
  imports: [
    ConfigModule,
    forwardRef(() => LogsModule),
  ],
  controllers: [HealthController],
  providers: [
    HealthService,
    HealthScheduler,
    LatencyTrackerService,
    RetryStrategyService,
  ],
  exports: [
    HealthService,
    LatencyTrackerService,
    RetryStrategyService,
  ],
})
export class HealthModule {}
