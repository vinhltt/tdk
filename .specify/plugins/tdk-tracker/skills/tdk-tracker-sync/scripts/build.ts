import { join } from 'node:path';

// The bundle inlines zod and yaml (and, through the shared TDK modules, commander): resolve zod and yaml from this
// build's own dependency folder so the bundle uses exactly the versions in package.json/bun.lock.
const result = await Bun.build({
  entrypoints: [join(import.meta.dir, 'tracker-action-plan.ts')],
  outdir: import.meta.dir,
  target: 'bun',
  format: 'esm',
  plugins: [{
    name: 'pinned-tracker-dependencies',
    setup(build) {
      build.onResolve({ filter: /^(yaml|zod)$/ }, ({ path }) => ({ path: Bun.resolveSync(path, import.meta.dir) }));
    },
  }],
});
if (!result.success) throw new AggregateError(result.logs, 'tracker-action-plan bundle build failed');
console.log(`Built tracker-action-plan.js (${result.outputs[0]!.size} bytes)`);
