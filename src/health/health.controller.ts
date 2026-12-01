import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { HealthService, type HealthReport } from './health.service.js';
import { ApiExcludeController } from '@nestjs/swagger';

// Not in the OpenAPI document: it's for monitors, not for the API's clients,
// and SPEC section 3 is its contract.
@ApiExcludeController()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async check(
    @Res({ passthrough: true }) response: Response,
  ): Promise<HealthReport> {
    const report = await this.health.check();
    if (report.status !== 'ok') {
      // 503 Service Unavailable: "I'm running, but I can't serve right now".
      // Set, not thrown: the monitor asked a question and the report is the
      // answer, so it's sent as it is rather than as an error body.
      response.status(503);
    }
    return report;
  }
}
