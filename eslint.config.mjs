import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['**/dist/', '**/coverage/', '**/generated/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['apps/web/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@center9/database', '@prisma/*'], message: 'apps/web must call the API, not access the database directly.' }] },
      ],
    },
  },
]);
