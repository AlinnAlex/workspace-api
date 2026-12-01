import { Body, Controller, Get, Param, Patch, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  createOrganizationBody,
  toOrganizationResponse,
  updateOrganizationBody,
  type CreateOrganizationBody,
  type OrganizationResponse,
  type UpdateOrganizationBody,
} from './organizations.dto.js';
import { OrganizationsService } from './organizations.service.js';

/**
 * The HTTP way into the organizations use cases. It turns a request into a
 * service call and the result into a response, and nothing more.
 *
 * One resource, two URLs: the collection `/organizations` and one
 * organization `/organizations/:slug`. The method says what to do with it,
 * and the status code says how it went.
 *
 * No try/catch: an error a service throws goes on to ProblemDetailsFilter,
 * which answers for every route the same way.
 *
 * Every method returns an OrganizationResponse made by toOrganizationResponse,
 * never the Organization the service returned: what a client sees is decided
 * in organizations.dto.ts, field by field.
 */
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  /** 201 with the new organization, and its URL in `Location`. */
  @Post()
  async create(
    @Body({ schema: createOrganizationBody }) body: CreateOrganizationBody,
    // passthrough: Nest still sends what the method returns. Without it,
    // Nest leaves the whole response to this code.
    @Res({ passthrough: true }) response: Response,
  ): Promise<OrganizationResponse> {
    const organization = await this.organizations.create(body);
    response.location(`/organizations/${organization.slug}`);
    return toOrganizationResponse(organization);
  }

  @Get(':slug')
  async findOne(@Param('slug') slug: string): Promise<OrganizationResponse> {
    const organization = await this.organizations.findBySlug(slug);
    return toOrganizationResponse(organization);
  }

  /** Changes the fields the body names; 200 with the organization as it is now. */
  @Patch(':slug')
  async update(
    @Param('slug') slug: string,
    @Body({ schema: updateOrganizationBody }) body: UpdateOrganizationBody,
  ): Promise<OrganizationResponse> {
    const organization = await this.organizations.rename(slug, body.name);
    return toOrganizationResponse(organization);
  }
}
