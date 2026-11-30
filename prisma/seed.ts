// Known starting data for a local database: `npx prisma db seed`.
// Run it after `npx prisma migrate reset`, or any time: it adds what's missing
// and leaves rows that are already there alone, so running it twice is safe.
//
// Plain SQL through pg, like a migration: Node runs this file as it is, with
// no build, and it doesn't depend on the app's code.
import pg from 'pg';

if (process.env.DATABASE_URL === undefined) {
  process.loadEnvFile('.env');
}

const organizations = [
  { name: 'Acme Corp', slug: 'acme', plan: 'team' },
  { name: 'Initech', slug: 'initech', plan: 'free' },
];

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  for (const { name, slug, plan } of organizations) {
    // ON CONFLICT DO NOTHING: a slug that already exists keeps its row as it
    // is, including any rename you made since.
    const result = await client.query(
      `INSERT INTO organizations (name, slug, plan)
       VALUES ($1, $2, $3)
       ON CONFLICT (slug) DO NOTHING`,
      [name, slug, plan],
    );
    console.log(
      `${slug}: ${result.rowCount === 1 ? 'added' : 'already there'}`,
    );
  }
} finally {
  await client.end();
}
