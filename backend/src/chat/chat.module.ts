import { Module } from '@nestjs/common';
import { ChatController } from './chat.controller';
import { ProvidersModule } from '../providers/providers.module';

@Module({
  imports: [ProvidersModule],
  controllers: [ChatController],
})
export class ChatModule {}
