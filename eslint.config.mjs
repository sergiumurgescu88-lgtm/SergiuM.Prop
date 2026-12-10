import js from '@eslint/js';
import esbuild from 'esbuild';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const espree = require('espree');

/**
 * TypeScript 7.x compatible ESLint parser backed by esbuild + espree.
 * Strips TS type annotations/interfaces via esbuild, then hands standard JS/JSX AST to ESLint.
 */
const tsEsbuildParser = {
  meta: {
    name: 'aurumdesk-esbuild-ts-parser',
    version: '1.0.0',
  },
  parseForESLint(code, options = {}) {
    const filePath = String(options.filePath || 'file.ts');
    const loader = filePath.endsWith('.tsx') || filePath.endsWith('.jsx') ? 'tsx' : 'ts';
    const transformed = esbuild.transformSync(code, {
      loader,
      jsx: 'transform',
      format: 'esm',
      target: 'esnext',
      sourcemap: false,
    });
    const ast = espree.parse(transformed.code, {
      ecmaVersion: 'latest',
      sourceType: 'module',
      range: true,
      loc: true,
      tokens: true,
      comment: true,
    });
    return {
      ast,
      services: {},
      scopeManager: null,
      visitorKeys: null,
    };
  },
};

export default [
  {
    ignores: [
      'dist/**',
      'dist-server/**',
      '.next/**',
      'node_modules/**',
      'coverage/**',
      'backups/**',
      'public/sw.js',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsEsbuildParser,
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      'no-undef': 'off', // TypeScript (`tsc --noEmit`) performs full symbol & DOM/Node global checks
      'no-useless-escape': 'off', // Avoid source-offset mismatch between TS source and esbuild AST ranges
      'no-useless-assignment': 'warn',
      'no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-empty': ['warn', { allowEmptyCatch: true }],
    },
  },
  {
    files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      'no-undef': 'off',
      'no-useless-assignment': 'warn',
      'no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-empty': ['warn', { allowEmptyCatch: true }],
    },
  },
];
