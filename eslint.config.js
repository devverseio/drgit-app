import tsPlugin from '@typescript-eslint/eslint-plugin';
import typescriptParser from '@typescript-eslint/parser';
import jsdoc from 'eslint-plugin-jsdoc';
import jsonPlugin from 'eslint-plugin-json';
import prettier from 'eslint-plugin-prettier';
import yamlPlugin from 'eslint-plugin-yaml';
import jsonParser from 'jsonc-eslint-parser';
import yamlParser from 'yaml-eslint-parser';

export default [
  {
    files: ['**/*.{js,ts,json,yml,yaml}'],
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
      'no-param-reassign': 'error',
      'class-methods-use-this': 'off',
      'no-underscore-dangle': 'error',
      'consistent-return': 'warn',
      'jsdoc/require-jsdoc': 'warn',
      'jsdoc/require-param': 'warn',
      'jsdoc/require-returns': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'after-used',
          ignoreRestSiblings: true,
          varsIgnorePattern: '^_',
          argsIgnorePattern: '^_'
        }
      ]
    }
  },
  {
    files: [
      '**/*.{yml,yaml}'
    ],
    languageOptions: {
      parser: yamlParser // Use yaml-eslint-parser for YAML files
    },
    plugins: {
      yaml: yamlPlugin
    }
  },
  {
    files: ['**/*.js']
  },
  {
    ignores: ['node_modules', 'dist', 'src/templates']
  }
];
