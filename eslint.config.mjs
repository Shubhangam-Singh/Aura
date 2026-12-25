import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['supabase/functions/_shared/vendor/**', '**/node_modules/**', '**/.next/**', '**/.expo/**', '**/dist/**', '**/test-results/**', '**/next-env.d.ts', '**/expo-env.d.ts', 'packages/shared/src/database.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  { files: ['**/*.{mjs,js,cjs}'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  { files: ['**/*.{cjs,config.js}', '**/jest.setup.js'], languageOptions: { sourceType: 'commonjs' }, rules: { '@typescript-eslint/no-require-imports': 'off' } },
);
