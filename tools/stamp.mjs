// Перед выкладкой: node tools/stamp.mjs. Прописывает версии файлов в index.html, чтобы браузер не держал старые
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), page = new URL('index.html', root), html = readFileSync(page, 'utf8'), rx = /(<script type="importmap">)(.*?)(<\/script>)/s;
const map = JSON.parse(html.match(rx)[2]); for (const k in map.imports) if (k.startsWith('./')) delete map.imports[k];
for (const d of ['src', 'assets']) for (const f of readdirSync(new URL(d, root)).filter(f => f.endsWith('.js')).sort()) map.imports[`./${d}/${f}`] = `./${d}/${f}?v=${createHash('sha1').update(readFileSync(new URL(`${d}/${f}`, root))).digest('hex').slice(0, 8)}`;
writeFileSync(page, html.replace(rx, (_, a, b, c) => a + JSON.stringify(map) + c)); console.log('версии прописаны:', Object.keys(map.imports).filter(k => k.startsWith('./')).length);
