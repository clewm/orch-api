import { Module } from '@nestjs/common';
import { RouterService } from './router.service';
import { ProviderController } from './provider.controller';

@Module({
  controllers: [ProviderController],
  providers: [RouterService],
  exports: [RouterService],
})
export class ProvidersModule {}
