import { Body, Controller, Get, Put } from '@nestjs/common';
import { ConfigService } from '../config/config.service';

@Controller('admin')
export class ProxyController {
  constructor(private readonly cfg: ConfigService) {}

  @Get('proxy-status')
  getStatus() {
    return {
      enabled: this.cfg.isProxyEnabled(),
    };
  }

  @Put('proxy-status')
  setStatus(@Body() body: { enabled: boolean }) {
    this.cfg.setProxyEnabled(body.enabled ?? false);
    return {
      enabled: this.cfg.isProxyEnabled(),
    };
  }
}
