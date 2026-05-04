import { Module, forwardRef } from '@nestjs/common';
import { RouterService } from './router.service';
import { ProviderController } from './provider.controller';
import { ModelGroupController } from './model-group.controller';
import { ModelGroupService } from './model-group.service';
import { ProxyController } from './proxy.controller';
import { HealthModule } from '../health/health.module';

@Module({
  imports: [
    forwardRef(() => HealthModule),
  ],
  controllers: [ProviderController, ModelGroupController, ProxyController],
  providers: [RouterService, ModelGroupService],
  exports: [RouterService, ModelGroupService],
})
export class ProvidersModule {}
