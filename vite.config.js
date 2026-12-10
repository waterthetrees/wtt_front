import path from 'node:path';
import { cpSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

// Vite bundles this config file and injects __dirname, so this equals the
// project root (the directory containing vite.config.js).
const root = __dirname;

// Replaces the CopyPlugin from webpack.config.js: copies client/src/assets
// into client/public/assets after the build.
function copyAssets() {
  return {
    name: 'copy-assets',
    apply: 'build',
    closeBundle() {
      cpSync(
        path.resolve(root, 'client/src/assets'),
        path.resolve(root, 'client/public/assets'),
        { recursive: true }
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  const isAnalyze = mode === 'analyze';
  const isProduction = mode === 'production' || isAnalyze;

  return {
    devtool: isProduction ? 'source-map' : 'eval-source-map',
    esbuild: {
      // JSX syntax appears in .js files in this project (the babel setup
      // handles the actual transform), but esbuild needs the jsx loader to
      // parse them when scanning dependencies in dev.
      loader: {
        '.js': 'jsx',
      },
    },
    resolve: {
      alias: {
        // Provide an alias to the root source directory, so everything can be
        // imported with absolute paths, making it easier to move files around.
        '@': path.resolve(root, 'client/src'),
      },
    },
    plugins: [
      react({
        // Load the project's babel config (presets and plugins such as
        // styled-components, @babel/plugin-transform-runtime and
        // babel-plugin-direct-import) for all source files, matching the
        // babel-loader setup previously configured in webpack.config.js.
        babel: {
          configFile: path.resolve(root, 'babel.config.json'),
          // Preserve ES modules: babel-loader (used previously) set
          // supportsStaticESM, so @babel/preset-env does not transpile
          // import/export to require().
          caller: {
            name: 'vite',
            supportsStaticESM: true,
            supportsDynamicImport: true,
            supportsTopLevelAwait: true,
          },
        },
      }),
      ...(isAnalyze ? [visualizer({ open: true })] : []),
      copyAssets(),
    ],
    build: {
      outDir: path.resolve(root, 'client/public'),
      sourcemap: isProduction,
      rollupOptions: {
        // The root index.html references the JS entry via a module script
        // tag; Vite picks that up as an entry.
        input: path.resolve(root, 'index.html'),
      },
    },
    server: {
      // Port 3000 is baked into the configuration for the mapbox API, so the
      // dev-server needs to use it so that we can hit the API.
      port: 3000,
      watch: {
        usePolling: true,
      },
    },
  };
});
