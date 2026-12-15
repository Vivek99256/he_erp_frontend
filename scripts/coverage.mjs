// Reports navigation operations that have no screen spec in features/*/screens.tsx. Usage: npm run coverage
import { readFileSync, readdirSync } from 'node:fs';
const nav = readFileSync('config/navigation.ts', 'utf8');
// Rebuild op ids by evaluating the modules array text.
const body = nav.slice(nav.indexOf('const modules: Mod[] = ['), nav.indexOf('function build()'));
const modules = eval(body.replace(/^const modules: Mod\[\] = /, '(').replace(/;\s*$/, ')'));
const ids = modules.flatMap((m) => m.subs.flatMap((s) => s.ops.map((o) => `${m.slug}.${s.slug}.${o[0]}`)));
const src = readdirSync('features', { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => { try { return [readFileSync(`features/${d.name}/screens.tsx`, 'utf8')]; } catch { return []; } }).join('\n');
const missing = ids.filter((id) => !new RegExp(`['"]${id.replace(/\./g, '\\.')}['"]`).test(src));
console.log(`${ids.length - missing.length}/${ids.length} operations have a screen spec.`);
if (missing.length) console.log('Missing:\n' + missing.map((m) => '  ' + m).join('\n'));
process.exit(0);
