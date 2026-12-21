import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CliModule } from '../src/cli/cli.module.js';
import { runCommand, type Output } from '../src/cli/commands.js';
import { AppConfig } from '../src/config/config.js';
import { aNewOrganization } from '../src/organizations/organizations.builder.js';
import { OrganizationsService } from '../src/organizations/organizations.service.js';
import { testConfig } from './app.js';

// Runs the operator's commands in-process, the way src/cli/main.ts does, but
// against the tests' database and with the output collected instead of
// printed.
describe('operator command line', () => {
  let app: INestApplicationContext;
  let out: string[];
  let err: string[];
  const output: Output = {
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  };

  beforeAll(async () => {
    // What src/cli/main.ts builds, with the tests' configuration.
    const moduleRef = await Test.createTestingModule({ imports: [CliModule] })
      .overrideProvider(AppConfig)
      .useValue(testConfig())
      .compile();
    app = await moduleRef.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    out = [];
    err = [];
  });

  // An organization that exists, made through the same service the HTTP API
  // uses. The tests check printed lines that contain its name, so they state
  // the name rather than rely on the builder's default.
  async function givenOrganization(): Promise<string> {
    const organization = await app
      .get(OrganizationsService)
      .create(aNewOrganization({ name: 'Acme Corp' }));
    return organization.slug;
  }

  it('shows an organization', async () => {
    const slug = await givenOrganization();

    const code = await runCommand(app, ['org:show', slug], output);

    expect(code).toBe(0);
    expect(out).toEqual([`${slug}: Acme Corp, plan free`]);
  });

  it('changes the plan', async () => {
    const slug = await givenOrganization();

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
    const slug = await givenOrganization();

    const code = await runCommand(app, ['org:set-plan', slug, 'gold'], output);

    expect(code).toBe(2);
    expect(err[0]).toMatch(/unknown plan "gold"/);
  });

  it("keeps the operator's note and shows it", async () => {
    const slug = await givenOrganization();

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
    const slug = await givenOrganization();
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
