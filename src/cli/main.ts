import { NestFactory } from '@nestjs/core';
import { CliModule } from './cli.module.js';
import { runCommand } from './commands.js';

// The operator's command line: `npm run cli -- <command> <arguments>`.
//
// An application context is a Nest app without the HTTP part: the same
// modules and providers, built by the same container, but nothing listens on
// a port. Only warnings and errors are logged, so the terminal shows the
// command's own output.
const app = await NestFactory.createApplicationContext(CliModule, {
  logger: ['warn', 'error'],
});
try {
  process.exitCode = await runCommand(app, process.argv.slice(2), {
    out: (line) => console.log(line),
    err: (line) => console.error(line),
  });
} finally {
  // Closes the database pool, so the process can exit.
  await app.close();
}
