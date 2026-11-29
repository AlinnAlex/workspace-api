/**
 * An organization as the rest of the app sees it. It's declared here rather
 * than imported from the generated Prisma client, so code above the repository
 * doesn't depend on Prisma. Prisma's rows have the same shape, so the
 * repository can return them as they are.
 */
export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: Plan;
  createdAt: Date;
}

export const PLANS = ['free', 'team', 'enterprise'] as const;
export type Plan = (typeof PLANS)[number];

export function isPlan(value: string): value is Plan {
  return (PLANS as readonly string[]).includes(value);
}
