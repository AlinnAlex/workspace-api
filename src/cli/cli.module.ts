import { Module } from '@nestjs/common';
import { OrganizationsModule } from '../organizations/organizations.module.js';

/**
 * Everything the operator's commands need, and nothing they don't: no
 * controllers and no HTTP server, only the use cases and what they depend on.
 */
@Module({
  imports: [OrganizationsModule],
})
export class CliModule {}
