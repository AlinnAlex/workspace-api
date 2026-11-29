import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { toHttpException } from '../common/http-errors.js';
import type { Organization } from './organization.js';
import { CreateOrganizationInput, OrganizationsService } from './organizations.service.js';


/**
 * The HTTP way into the organizations use cases. It turns a request into a
 * service call and the result into a response, and nothing more.
 */
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post()
  async create(@Body() body: unknown): Promise<Organization> {
    const input = readCreateBody(body);
    try {
      return await this.organizations.create(input);
    } catch (error) {
      throw toHttpException(error);
    }
  }

  @Get(':slug')
  async findOne(@Param('slug') slug: string): Promise<Organization> {
    try {
      return await this.organizations.findBySlug(slug);
    } catch (error) {
      throw toHttpException(error);
    }
  }
}

// The controller checks only that the body has the right shape: the fields a
// create needs, of the right types. Whether their values are allowed is a
// rule, and rules are the service's job. Lesson 9 replaces this function with
// a validated DTO.
function readCreateBody(body: unknown): CreateOrganizationInput {
  if (typeof body !== 'object' || body === null) {
    throw new BadRequestException('the body must be a JSON object');
  }
  const { name, slug } = body as Record<string, unknown>;
  if (typeof name !== 'string') {
    throw new BadRequestException('name must be a string');
  }
  if (slug !== undefined && typeof slug !== 'string') {
    throw new BadRequestException('slug must be a string');
  }
  return { name, slug };
}
