import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ConfigService, ModelGroupConfig, GroupProviderConfig } from '../config/config.service';
import { ModelGroupService } from './model-group.service';

@Controller('admin/model-groups')
export class ModelGroupController {
  constructor(
    private readonly cfg: ConfigService,
    private readonly modelGroupService: ModelGroupService,
  ) {}

  // ──────────────── Model Groups ────────────────

  @Get()
  listGroups() {
    return this.cfg.getModelGroups();
  }

  @Get(':id')
  getGroup(@Param('id') id: string) {
    const group = this.cfg.getModelGroup(id);
    if (!group) {
      return { error: 'Group not found' };
    }
    // 获取该组的所有 provider 配置
    const providers = this.cfg.getGroupProvidersWithConfigs(id);
    return { ...group, providers };
  }

  @Post()
  createGroup(@Body() body: Partial<ModelGroupConfig>) {
    return this.cfg.upsertModelGroup(body);
  }

  @Put(':id')
  updateGroup(@Param('id') id: string, @Body() body: Partial<ModelGroupConfig>) {
    return this.cfg.upsertModelGroup({ ...body, id });
  }

  @Delete(':id')
  removeGroup(@Param('id') id: string) {
    this.cfg.removeModelGroup(id);
    return { ok: true };
  }

  // ──────────────── Group Providers ────────────────

  @Get(':id/providers')
  listGroupProviders(@Param('id') id: string) {
    return this.cfg.getGroupProvidersWithConfigs(id);
  }

  @Post('providers')
  createGroupProvider(@Body() body: Partial<GroupProviderConfig>) {
    return this.cfg.upsertGroupProvider(body);
  }

  @Put('providers/:id')
  updateGroupProvider(@Param('id') id: string, @Body() body: Partial<GroupProviderConfig>) {
    return this.cfg.upsertGroupProvider({ ...body, id });
  }

  @Delete('providers/:id')
  removeGroupProvider(@Param('id') id: string) {
    this.cfg.removeGroupProvider(id);
    return { ok: true };
  }

  // ──────────────── 路由调度 ────────────────

  @Get('route/preview')
  previewRoute(@Query('model') model: string) {
    if (!model) {
      return { error: 'model is required' };
    }
    return this.modelGroupService.getRouteInfo(model);
  }
}
