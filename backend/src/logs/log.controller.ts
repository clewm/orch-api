import { Controller, Delete, Get } from '@nestjs/common';
import { LogService } from './log.service';

@Controller('admin/logs')
export class LogController {
  constructor(private readonly logs: LogService) {}

  @Get()
  list() {
    return this.logs.list();
  }

  @Delete()
  clear() {
    this.logs.clear();
    return { ok: true };
  }
}
