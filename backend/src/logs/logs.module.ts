import { Global, Module } from '@nestjs/common';
import { LogService } from './log.service';
import { LogController } from './log.controller';

@Global()
@Module({
  controllers: [LogController],
  providers: [LogService],
  exports: [LogService],
})
export class LogsModule {}
