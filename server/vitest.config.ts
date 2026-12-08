import 'dotenv/config';
import { defineConfig } from 'vitest/config';

function resolveTestDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) {
    return process.env.TEST_DATABASE_URL;
  }

  const base = process.env.DATABASE_URL;
  if (!base) {
    throw new Error('Configura DATABASE_URL o TEST_DATABASE_URL en server/.env');
  }

  // Never run the test suite against the dev/shared database.
  return base.replace(/\/([^/?]+)(\?.*)?$/, (_match, database: string, query = '') => {
    return `/${database}_test${query}`;
  });
}

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: resolveTestDatabaseUrl(),
    },
  },
});
