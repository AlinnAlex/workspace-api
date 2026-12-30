/**
 * An organization as the rest of the app sees it. It's declared here rather
 * than imported from the generated Prisma client, so code above the repository
 * doesn't depend on Prisma. The repository returns Prisma's rows as they
 * are, which works because they have these fields. A row can have more (every
 * field of the Prisma model), so this is the least an organization holds,
 * not the most. What a client sees is decided in organizations.dto.ts.
 */
export interface Organization {
  id: string;
  name: string;
  slug: string;
  description: string | null
  timezone: string
  plan: Plan;
  createdAt: Date;
  /** The operator's private note (`org:note`), or null. Never shown to customers. */
  operatorNote: string | null;
}

export const PLANS = ['free', 'team', 'enterprise'] as const;
export type Plan = (typeof PLANS)[number];

export function isPlan(value: string): value is Plan {
  return (PLANS as readonly string[]).includes(value);
}
