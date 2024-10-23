import tsPlugin from '@typescript-eslint/eslint-plugin';
import typescriptParser from '@typescript-eslint/parser';
import jsdoc from 'eslint-plugin-jsdoc';
import jsonPlugin from 'eslint-plugin-json';
import prettier from 'eslint-plugin-prettier'; // Import Prettier plugin
import jsonParser from 'jsonc-eslint-parser';

export default [
  {
    files: ['**/*.json'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parser: jsonParser
    },
    plugins: {
      json: jsonPlugin.configs['recommended-with-comments-legacy'],
      prettier
    },
    rules: {
      'prettier/prettier': 'warn'
    }
  },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: typescriptParser,
      ecmaVersion: 'latest',
      sourceType: 'module'
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      jsdoc: jsdoc.configs['recommended-typescript'],
      prettier
    },
    rules: {
      'arrow-body-style': ['warn', 'always'],
      'no-param-reassign': 'off',
      'class-methods-use-this': 'off',
      'no-underscore-dangle': 'error',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      'no-console': 'warn',
      curly: 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { vars: 'all', args: 'after-used', ignoreRestSiblings: true }],
      'array-element-newline': 'off',
      'jsdoc/require-jsdoc': 'off',
      'jsdoc/require-param': 'off',
      'jsdoc/require-returns': 'off',
      'jsdoc/check-param-names': 'off',
      'default-case': 'off',
      'consistent-return': 'off',
      'prettier/prettier': 'warn'
    }
  },
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module'
    },
    plugins: {
      prettier
    },
    rules: {
      'prettier/prettier': 'warn'
    }
  },
  {
    ignores: ['node_modules', 'dist']
  }
];
