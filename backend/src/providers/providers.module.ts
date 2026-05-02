import { Module } from '@nestjs/common';
import { RouterService } from './router.service';
import { ProviderController } from './provider.controller';
import { ModelGroupController } from './model-group.controller';
import { ModelGroupService } from './model-group.service';
import { ProxyController } from './proxy.controller';

@Module({
  controllers: [ProviderController, ModelGroupController, ProxyController],
  providers: [RouterService, ModelGroupService],
  exports: [RouterService, ModelGroupService],
})
export class ProvidersModule {}
