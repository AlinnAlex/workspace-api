import { Logger } from '@nestjs/common';

// Integration tests build PrismaService without Nest, so nothing sets a log
// level, and its debug line for every SQL statement would fill the output.
// Keep what signals a problem.
Logger.overrideLogger(['warn', 'error', 'fatal']);
