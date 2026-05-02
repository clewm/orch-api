import { Body, Controller, Get, Put } from '@nestjs/common';
import { ConfigService, SystemConfig } from './config.service';

@Controller('admin/system-config')
export class SystemConfigController {
  constructor(private readonly cfg: ConfigService) {}

  @Get()
  getConfig(): SystemConfig {
    return this.cfg.getSystemConfig();
  }

  @Put()
  saveConfig(@Body() body: Partial<SystemConfig>): SystemConfig {
    return this.cfg.saveSystemConfig(body);
  }
}