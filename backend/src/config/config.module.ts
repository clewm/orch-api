import { Global, Module } from '@nestjs/common';
import { ConfigService } from './config.service';
import { SystemConfigController } from './system-config.controller';

@Global()
@Module({
  controllers: [SystemConfigController],
  providers: [ConfigService],
  exports: [ConfigService],
})
export class ConfigModule {}
