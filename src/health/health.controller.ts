import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService, type HealthReport } from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async check(): Promise<HealthReport> {
    const report = await this.health.check();
    if (report.status !== 'ok') {
      // 503 Service Unavailable: "I'm running, but I can't serve right now".
      // The report becomes the response body.
      throw new ServiceUnavailableException(report);
    }
    return report;
  }
}

