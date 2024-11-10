import alias from '@rollup/plugin-alias';
import commonjs from '@rollup/plugin-commonjs';
import resolve from '@rollup/plugin-node-resolve';
import path from 'path';
import del from 'rollup-plugin-delete';
import { string } from 'rollup-plugin-string';
import { terser } from 'rollup-plugin-terser';
import typescript from 'rollup-plugin-typescript2';
import { visualizer } from 'rollup-plugin-visualizer';

/** @type {import('rollup').RollupOptions} */
export default {
  input: 'src/index.ts',
  output: {
    dir: 'dist',
    format: 'es',
    sourcemap: true,
    sourcemapDebugIds: true
  },
  plugins: [
    del({ targets: 'dist/*' }),
    alias({
      entries: [
        { find: '~', replacement: path.resolve('src') }]
    }),
    string({ include: 'src/templates/**/*.md' }),
    resolve(),
    commonjs(),
    typescript({
      tsconfig: './tsconfig.json'
    }),
    terser({
      compress: {
        drop_console: process.env.NODE_ENV === 'production',
        reduce_vars: true
      },
      format: {
        comments: false
      }
    }),
    visualizer({
      open: false,
      filename: 'bundle-visualizer.html',
      template: 'sunburst',
      gzipSize: true,
      brotliSize: true
    })

  ],
  external: [
    'probot',
    'lodash',
    'tiktoken',
    'handlebars',
    '@octokit/plugin-rest-endpoint-methods',
    '@ai-sdk/openai',
    'ai',
    'zod',
    'js-yaml'
  ],
  onwarn(warning, warn) {
    // Suppress warnings from any file in node_modules
    if (warning.id && warning.id.includes('node_modules')) {
      return;
    }

    // Suppress circular dependencies
    if (warning.code === 'CIRCULAR_DEPENDENCY') {
      return;
    }

    // Use Rollup's default warning handler for everything else
    warn(warning);
  }
};
