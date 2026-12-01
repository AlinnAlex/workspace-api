import type { INestApplicationContext } from '@nestjs/common';
import { DomainError } from '../common/errors.js';
import {
  isPlan,
  PLANS,
  type Organization,
} from '../organizations/organization.js';
import { OrganizationsService } from '../organizations/organizations.service.js';

/** Where a command writes: the terminal in main.ts, an array in tests. */
export interface Output {
  out(line: string): void;
  err(line: string): void;
}

const USAGE = [
  'Usage:',
  '  npm run cli -- org:show <slug>',
  `  npm run cli -- org:set-plan <slug> <${PLANS.join('|')}>`,
  '  npm run cli -- org:note <slug> "<text>"   (empty text removes the note)'
].join('\n');

/**
 * Runs one operator command and returns the exit code: 0 when it worked, 1
 * when the use case refused (unknown slug, broken rule), 2 when the command
 * itself was wrong.
 */
export async function runCommand(
  app: INestApplicationContext,
  args: string[],
  output: Output,
): Promise<number> {
  const organizations = app.get(OrganizationsService);
  const [command, ...rest] = args;

  try {
    if (command === 'org:show' && rest.length === 1) {
      const [slug = ''] = rest;
      output.out(describe(await organizations.findBySlug(slug)));
      return 0;
    }
    if (command === 'org:set-plan' && rest.length === 2) {
      const [slug = '', plan = ''] = rest;
      // Like the controller's body check: the command makes sure it has a
      // plan at all; the service decides what may be done with it.
      if (!isPlan(plan)) {
        output.err(`unknown plan "${plan}": use ${PLANS.join(', ')}`);
        return 2;
      }
      output.out(describe(await organizations.setPlan(slug, plan)));
      return 0;
    }
    if (command === 'org:note' && rest.length === 2) {
      const [slug = '', note = ''] = rest;
      output.out(describe(await organizations.setOperatorNote(slug, note)));
      return 0;
    }
    output.err(USAGE);
    return 2;
  } catch (error) {
    // The errors the controller turns into 404, 409 and 400, reported the
    // terminal's way: a message on stderr and an exit code.
    if (error instanceof DomainError) {
      output.err(error.message);
      return 1;
    }
    throw error;
  }
}

// The operator's view of an organization: everything the operator needs,
// the note included.
function describe(organization: Organization): string {
  const summary = `${organization.slug}: ${organization.name}, plan ${organization.plan}`;
  return organization.operatorNote === null
    ? summary
    : `${summary}\nnote: ${organization.operatorNote}`;
}
