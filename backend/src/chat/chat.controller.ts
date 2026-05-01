import { Body, Controller, Post, Res } from '@nestjs/common';
import { Response } from 'express';
import { RouterService, Format } from '../providers/router.service';

@Controller('v1')
export class ChatController {
  constructor(private readonly router: RouterService) {}

  /** OpenAI Chat Completions: POST /v1/chat/completions */
  @Post('chat/completions')
  openai(@Body() body: any, @Res() res: Response) {
    return this.handle('openai', body, res, '/v1/chat/completions');
  }

  /** Anthropic Messages: POST /v1/messages */
  @Post('messages')
  claude(@Body() body: any, @Res() res: Response) {
    return this.handle('anthropic', body, res, '/v1/messages');
  }

  /** OpenAI Responses API: POST /v1/responses */
  @Post('responses')
  responses(@Body() body: any, @Res() res: Response) {
    return this.handle('responses', body, res, '/v1/responses');
  }

  private async handle(format: Format, body: any, res: Response, endpoint: string) {
    const stream = body?.stream === true;
    const req = { format, body: body || {}, endpoint };

    if (stream) {
      res.setHeader('X-Accel-Buffering', 'no');
      try {
        await this.router.routeStream(req, res);
      } catch (e: any) {
        if (!res.headersSent) {
          res.status(e?.status || 502).json({ error: { message: e?.message || String(e) } });
        }
      }
      return;
    }

    try {
      const result = await this.router.route(req);
      res.status(result.status).json(result.data);
    } catch (e: any) {
      res.status(e?.status || 502).json({ error: { message: e?.message, attempts: e?.attempts } });
    }
  }
}
