import alias from '@rollup/plugin-alias';
import commonjs from '@rollup/plugin-commonjs';
import resolve from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';
import path from 'path';
import del from 'rollup-plugin-delete';
import { terser } from 'rollup-plugin-terser';
import { visualizer } from 'rollup-plugin-visualizer';

export default {
  input: 'src/index.ts',
  output: {
    dir: 'dist',
    format: 'es',
    sourcemap: true,
    entryFileNames: '[name].[hash].js',
    chunkFileNames: '[name].[hash].js',
    assetFileNames: '[name].[hash][extname]'
  },
  plugins: [
    del({ targets: 'dist/*' }),
    alias({
      entries: [
        { find: '~configs', replacement: path.resolve('src/configs') },
        { find: '~helpers', replacement: path.resolve('src/helpers') },
        { find: '~types', replacement: path.resolve('src/common/types') }
      ]
    }),
    resolve(),
    commonjs(),
    typescript({
      tsconfig: './tsconfig.json',
      declaration: true,
      declarationDir: 'dist',
      noEmitOnError: true,
      strict: true
    }),
    terser({
      compress: {
        drop_console: true,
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
  external: ['probot'],
  onwarn(warning, warn) {
    // Suppress warnings from any file in node_modules
    if (warning.id && warning.id.includes('node_modules')) return;

    // Suppress circular dependencies
    if (warning.code === 'CIRCULAR_DEPENDENCY') return;

    // Use Rollup's default warning handler for everything else
    warn(warning);
  }
};
