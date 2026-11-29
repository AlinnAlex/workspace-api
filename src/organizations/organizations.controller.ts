import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { toHttpException } from '../common/http-errors.js';
import type { Organization } from './organization.js';
import {
  OrganizationsService,
  type CreateOrganizationInput,
} from './organizations.service.js';

/**
 * The HTTP way into the organizations use cases. It turns a request into a
 * service call and the result into a response, and nothing more.
 *
 * One resource, two URLs: the collection `/organizations` and one
 * organization `/organizations/:slug`. The method says what to do with it,
 * and the status code says how it went.
 */
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  /** 201 with the new organization, and its URL in `Location`. */
  @Post()
  async create(
    @Body() body: unknown,
    // passthrough: Nest still sends what the method returns. Without it,
    // Nest leaves the whole response to this code.
    @Res({ passthrough: true }) response: Response,
  ): Promise<Organization> {
    const input = readCreateBody(body);
    try {
      const organization = await this.organizations.create(input);
      response.location(`/organizations/${organization.slug}`);
      return organization;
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

  /** Changes the fields the body names; 200 with the organization as it is now. */
  @Patch(':slug')
  async update(
    @Param('slug') slug: string,
    @Body() body: unknown,
  ): Promise<Organization> {
    const { name } = readUpdateBody(body);
    try {
      return await this.organizations.rename(slug, name);
    } catch (error) {
      throw toHttpException(error);
    }
  }
}

// The controller checks only that the body has the right shape: the fields a
// use case needs, of the right types. Whether their values are allowed is a
// rule, and rules are the service's job. Lesson 9 replaces these functions
// with validated DTOs.
function readCreateBody(body: unknown): CreateOrganizationInput {
  const { name, slug } = readObject(body);
  if (typeof name !== 'string') {
    throw new BadRequestException('name must be a string');
  }
  if (slug !== undefined && typeof slug !== 'string') {
    throw new BadRequestException('slug must be a string');
  }
  return { name, slug };
}

// A PATCH body holds only the fields to change. The name is the only one a
// client may change today, so a PATCH without it has nothing to do.
function readUpdateBody(body: unknown): { name: string } {
  const { name } = readObject(body);
  if (typeof name !== 'string') {
    throw new BadRequestException('name must be a string');
  }
  return { name };
}

function readObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null) {
    throw new BadRequestException('the body must be a JSON object');
  }
  return body as Record<string, unknown>;
}
