import tsPlugin from '@typescript-eslint/eslint-plugin';
import typescriptParser from '@typescript-eslint/parser';
import jsdoc from 'eslint-plugin-jsdoc';
import jsonPlugin from 'eslint-plugin-json';
import prettier from 'eslint-plugin-prettier';
import jsonParser from 'jsonc-eslint-parser';

export default [
  {
    files: ['**/*.{js,ts,json}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module'
    },
    plugins: {
      prettier
    },
    rules: {
      'prettier/prettier': 'warn',
      curly: 'warn',
      'arrow-body-style': ['warn', 'as-needed'],
      'no-console': 'warn'
    }
  },
  {
    files: ['**/*.json'],
    languageOptions: {
      parser: jsonParser
    },
    plugins: {
      json: jsonPlugin
    },
    rules: {
      'prettier/prettier': 'warn'
    }
  },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: typescriptParser
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      jsdoc
    },
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { vars: 'all', args: 'after-used', ignoreRestSiblings: true }],
      'no-param-reassign': 'error',
      'class-methods-use-this': 'off',
      'no-underscore-dangle': 'error',
      'consistent-return': 'warn',
      'jsdoc/require-jsdoc': 'warn',
      'jsdoc/require-param': 'warn',
      'jsdoc/require-returns': 'warn'
    }
  },
  {
    files: ['**/*.js'],
    rules: {
      'prettier/prettier': 'warn'
    }
  },
  {
    ignores: ['node_modules', 'dist']
  }
];
