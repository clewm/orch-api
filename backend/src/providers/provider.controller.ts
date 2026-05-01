import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ConfigService, ProviderConfig } from '../config/config.service';

@Controller('admin/providers')
export class ProviderController {
  constructor(private readonly cfg: ConfigService) {}

  @Get()
  list() {
    // never leak api keys to UI in plaintext beyond a masked tail
    return this.cfg.getProviders().map((p) => ({
      ...p,
      apiKey: maskKey(p.apiKey),
    }));
  }

  @Get('config')
  getConfig() {
    const c = this.cfg.get();
    return {
      localApiKey: c.localApiKey,
      port: c.port,
    };
  }

  @Put('config')
  updateConfig(@Body() body: { localApiKey?: string }) {
    if (body.localApiKey) this.cfg.setLocalApiKey(body.localApiKey);
    return this.getConfig();
  }

  @Post()
  create(@Body() body: Partial<ProviderConfig>) {
    return this.cfg.upsertProvider({ ...body, id: undefined });
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Partial<ProviderConfig>) {
    return this.cfg.upsertProvider({ ...body, id });
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    this.cfg.removeProvider(id);
    return { ok: true };
  }
}

function maskKey(k: string): string {
  if (!k) return '';
  if (k.length <= 8) return '*'.repeat(k.length);
  return k.slice(0, 4) + '...' + k.slice(-4);
}
