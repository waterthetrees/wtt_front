# Webpack → Vite Migration Plan

Project: `wtt_front` (Water the Trees front end). Webpack 5 setup replaced by Vite 5, including the
dev server (`webpack-dev-server` → Vite dev server) and Storybook (→ `@storybook/react-vite`).
Jest/babel test setup stays unchanged (babel-jest + `babel.config.json`).

## 1. Dependencies (package.json)

Add (devDependencies):
- `vite` `^5.4.0` (Vite 5 keeps Node 18 support, matching `engines.node >=18` and the CI Node 18.x setup)
- `@vitejs/plugin-react` `^4.7.0` (Vite peer allows ^4 || ^5 || ^6)
- `rollup-plugin-visualizer` `^5.14.0` (replaces `webpack-bundle-analyzer` for `--mode analyze`)
- `@storybook/react-vite` `^7.6.24` (replaces `@storybook/react-webpack5`)

Storybook packages are bumped to the matching `^7.6.24` line (storybook, @storybook/react, @storybook/addon-essentials, @storybook/addon-interactions, @storybook/addon-links, @storybook/blocks) so the react-vite framework works with Vite 5. `eslint-plugin-storybook` stays at `^0.6.11` (lint-only, independent of the framework).

Remove (webpack-only):
- `webpack`, `webpack-cli`, `webpack-dev-server`
- `html-webpack-plugin`, `mini-css-extract-plugin`, `copy-webpack-plugin`
- `css-loader`, `style-loader`, `sass-loader`, `source-map-loader`
- `babel-loader`, `@pmmmwh/react-refresh-webpack-plugin`, `webpack-config-utils`, `webpack-bundle-analyzer`, `speed-measure-webpack-plugin`
- `react-refresh` (react-refresh/babel handled by @vitejs/plugin-react)
- `postcss`, `postcss-scss` (Vite has built-in PostCSS; scss via `sass`)
- `@storybook/react-webpack5` (replaced by `@storybook/react-vite`)

Keep:
- Babel/jest deps (`@babel/core`, `@babel/preset-env`, `@babel/preset-react`, `@babel/plugin-transform-runtime`, `babel-jest`, `babel-plugin-styled-components`, `babel-plugin-direct-import`) — still used by jest and possibly by the Vite React plugin.
- `sass` (Vite scss support), testing libs (@storybook/testing-library, @storybook/testing-react, @testing-library/*).

## 2. New `vite.config.js` (ESM)

Replaces `webpack.config.js`, replicating:
- `resolve.alias['@']` → `<root>/client/src` (same alias as webpack; jest moduleNameMapper already maps `@/`).
- `plugins`:
  - `@vitejs/plugin-react` (JSX transform + Fast Refresh; replaces babel-loader + react-refresh/babel + ReactRefreshWebpackPlugin).
  - Bundle analyzer when `mode === 'analyze'` (replaces `ifAnalyze(new BundleAnalyzerPlugin())`).
  - Custom (or plugin-based) copy of `client/src/assets` → `client/public/assets` (replaces CopyPlugin).
- `build.outDir` → `client/public`; `rollupOptions.input` is the root `index.html` only. The HTML at the project root is required so that Vite emits it at `outDir/index.html` (for HTML inputs, Vite uses the file's own path relative to root). The JS entry (`client/src/index.js`) is referenced from the HTML via a `<script type="module" src="./client/src/index.js">` tag; Vite picks that up as an entry and injects the built script tag into the HTML.
- `server.port: 3000` (mapbox API port is baked in), SPA history fallback (`appType: 'spa'` default) to replace `historyApiFallback: true`.
- Watch polling: Vite 5 `WatchOptions` uses `usePolling: true` (not `poll`), so set `server.watch = { usePolling: true }` to replicate webpack's `poll: true`.
- Sourcemaps: production (`mode === 'production'` or `'analyze'`) → `build.sourcemap: true` (emits `.map` files) plus top-level `devtool: 'source-map'`; dev → top-level `devtool: 'eval-source-map'`.
- Ignore mapbox-gl-legend source map parse warnings if feasible (Vite doesn't expose the webpack `ignoreWarnings`; low priority).

Babel config: verified in the installed `@vitejs/plugin-react@4.7` source that it does NOT auto-load the project `babel.config.json`; pass the option `react({ babel: { configFile: '<root>/babel.config.json' } })`. This enables the Babel transform for all non-node_modules source files, loading the existing babel.config.json (presets `@babel/env`, `@babel/preset-react`, plugins `styled-components`, `@babel/plugin-transform-runtime`, `babel-plugin-direct-import`) — the same presets/plugins the old babel-loader rules applied. Keep `babel.config.json` for jest.

Two extra babel option details (verified against the installed plugin-react source):
- A `caller` with `supportsStaticESM: true` must be passed, otherwise `@babel/preset-env` (modules: 'auto') transpiles `import`/`export` to `require()`, which prevents Vite's alias/plugin resolution of `@/` imports (the build then emits unresolved `require('@/...')` calls). babel-loader (the old loader) set this caller, so this replicates the old behavior.
- `caller.supportsDynamicImport: true` and `caller.supportsTopLevelAwait: true` are also set for parity.

## 3. package.json scripts

- `build`: `npm run build:data && vite build`
- `build:dev`: `npm run build:data && vite build --mode development`
- `build:analyze`: `npm run build:data && vite build --mode analyze`
- `watch`: `vite build --watch --mode development` (replaces `webpack --watch --env development`)
- `start:dev`: `vite` (replaces `webpack serve --env development`)
- Keep: `start`, `test`, `test:watch`, `test:coverage`, storybook scripts, lint scripts unchanged.

## 4. `index.html` (moved to project root)

The HTML template was at `client/src/index.html` (used by HtmlWebPackPlugin). It was moved to the project root because Vite emits HTML inputs at `outDir/<path relative to root>`, so a root-level `index.html` is required to get `client/public/index.html`.
- Add favicon link: `/assets/images/favicons/wtt-christmas-favicon.png` (file exists under `client/src/assets/images/favicons/`; assets dir is copied to `client/public/assets`).
- Remove/replace the `<!-- Built at <%= htmlWebpackPlugin.options.buildTime %> -->` comment.
- Keep existing `<div class="root">` mount point.
- Add `<script type="module" src="./client/src/index.js"></script>` in the body; Vite treats this as the JS entry and injects the built script tag into the generated HTML.

## 5. `.storybook/main.js`

- Change framework from `@storybook/react-webpack5` to `@storybook/react-vite`.
- Remove the `webpackFinal`/`import webpackConfigFunc from '../webpack.config'` alias logic (alias `'@'` now comes from the Vite config / react-vite framework).

## 6. Delete

- `webpack.config.js`.

## 7. Verification

- `npm install` (updates lockfile).
- `npm run build` → produces `client/public/index.html`, JS bundles, CSS files, copied `assets/`; no webpack references left in build config.
- Dev server: `npm run start:dev` on port 3000 with HMR.
- `npm test` (jest) and `npm run lint` still pass (babel/jest untouched).
- Check that JSX in `.js` files (e.g. `client/src/index.js`) still transforms (babel via plugin-react or esbuild jsx loader config).
- Check SCSS imports still work (Vite + `sass`).
- Check MUI direct imports still resolve (babel-plugin-direct-import behavior preserved if babel config is used by Vite).

Open questions to resolve during implementation:
1. Does Vite inject the JS entry into `client/src/index.html` when it is a rollup input alongside the JS entry? (Test empirically; fallback: add `<script type="module" src="...">` or use Vite html plugin options.)
2. RESOLVED: pass `babel: { configFile: '<root>/babel.config.json' }` to the react plugin (see section 2).
3. RESOLVED: Vite 5 WatchOptions uses `usePolling: true`; set `server.watch = { usePolling: true }`.
