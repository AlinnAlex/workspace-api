import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { CliModule } from '../src/cli/cli.module.js';
import { runCommand, type Output } from '../src/cli/commands.js';
import { OrganizationsService } from '../src/organizations/organizations.service.js';

// Runs the operator's commands in-process, against the real database, the way
// src/cli/main.ts does, but with the output collected instead of printed.
describe('operator command line', () => {
  let app: INestApplicationContext;
  let out: string[];
  let err: string[];
  const output: Output = {
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  };

  beforeAll(async () => {
    app = await NestFactory.createApplicationContext(CliModule, {
      logger: false,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    out = [];
    err = [];
  });

  // A new organization, made through the same service the HTTP API uses.
  async function newOrganization(): Promise<string> {
    const slug = `test-${randomUUID().slice(-12)}`;
    await app.get(OrganizationsService).create({ name: 'Acme Corp', slug });
    return slug;
  }

  it('shows an organization', async () => {
    const slug = await newOrganization();

    const code = await runCommand(app, ['org:show', slug], output);

    expect(code).toBe(0);
    expect(out).toEqual([`${slug}: Acme Corp, plan free`]);
  });

  it('changes the plan', async () => {
    const slug = await newOrganization();

    const code = await runCommand(app, ['org:set-plan', slug, 'team'], output);

    expect(code).toBe(0);
    expect(out).toEqual([`${slug}: Acme Corp, plan team`]);
    const stored = await app.get(OrganizationsService).findBySlug(slug);
    expect(stored.plan).toBe('team');
  });

  it('reports an unknown slug with exit code 1', async () => {
    const code = await runCommand(
      app,
      ['org:set-plan', 'no-such-org', 'team'],
      output,
    );

    expect(code).toBe(1);
    expect(err).toEqual(['organization "no-such-org" not found']);
  });

  it('refuses a plan that does not exist, with exit code 2', async () => {
    const slug = await newOrganization();

    const code = await runCommand(app, ['org:set-plan', slug, 'gold'], output);

    expect(code).toBe(2);
    expect(err[0]).toMatch(/unknown plan "gold"/);
  });

  it("keeps the operator's note and shows it", async () => {
    const slug = await newOrganization();

    const code = await runCommand(
      app,
      ['org:note', slug, '  Offered 40% off until March.  '],
      output,
    );

    expect(code).toBe(0);
    expect(out).toEqual([
      `${slug}: Acme Corp, plan free\nnote: Offered 40% off until March.`,
    ]);
    await runCommand(app, ['org:show', slug], output);
    expect(out[1]).toBe(out[0]);
  });

  it('removes the note when the text is empty', async () => {
    const slug = await newOrganization();
    await runCommand(app, ['org:note', slug, 'Churn risk.'], output);

    const code = await runCommand(app, ['org:note', slug, ''], output);

    expect(code).toBe(0);
    expect(out[1]).toBe(`${slug}: Acme Corp, plan free`);
  });

  it('prints the usage for a command it does not know', async () => {
    const code = await runCommand(app, ['org:delete', 'acme'], output);

    expect(code).toBe(2);
    expect(err[0]).toMatch(/^Usage:/);
  });
});
