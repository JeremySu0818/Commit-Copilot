import { context } from 'esbuild';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

const createProblemMatcherPlugin = (label) => {
  return {
    name: `esbuild-problem-matcher-${label.toLowerCase()}`,
    setup(build) {
      build.onStart(() => {
        console.log(`[*] ${label}: esbuild started...`);
      });
      build.onEnd((result) => {
        result.errors.forEach(({ text, location }) => {
          console.error(`[!] ${label} Error: ${text}`);
          if (location) {
            console.error(
              `    ${location.file}:${location.line}:${location.column}:`,
            );
          }
        });
        if (result.errors.length === 0) {
          console.log(`[*] ${label}: esbuild finished successfully.`);
        }
      });
    },
  };
};

async function main() {
  const extensionCtx = await context({
    entryPoints: ['src/extension/index.ts'],
    bundle: true,
    format: 'cjs',
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: 'node',
    target: ['node22'],
    outfile: 'out/extension.js',
    external: ['vscode'],
    logLevel: 'silent',
    plugins: [createProblemMatcherPlugin('Extension')],
  });

  const webviewCtx = await context({
    entryPoints: ['src/webview/main-view-entry.tsx'],
    bundle: true,
    format: 'iife',
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: 'browser',
    target: ['es2020'],
    // Match tsconfig.webview.json ("jsx": "react-jsx"): use the automatic
    // runtime so no React import is needed in source files.
    jsx: 'automatic',
    outfile: 'out/webview/main-view.js',
    logLevel: 'silent',
    plugins: [createProblemMatcherPlugin('Webview')],
  });

  if (watch) {
    await Promise.all([extensionCtx.watch(), webviewCtx.watch()]);
    console.log('[*] Watching for changes...');
  } else {
    await Promise.all([extensionCtx.rebuild(), webviewCtx.rebuild()]);
    await Promise.all([extensionCtx.dispose(), webviewCtx.dispose()]);
    console.log('\n');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
