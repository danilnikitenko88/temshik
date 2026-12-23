// Шансы, тексты и экономика темок без браузера
import { register } from 'node:module';
import fs from 'fs';
const src = fs.readFileSync('src/life.js', 'utf8'), pick = re => src.match(re)[0].replace('export ', '');
const { TEMKI, DELA, ZVONKI, PLACES, kto } = await import('./src/temki.js');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lib = new Function('clamp', pick(/export function odds[\s\S]*?\n}/) + '\n' + pick(/export function roll.*/) + '\n' + pick(/export const amount.*/) + '\nreturn {odds,roll,amount}')(clamp);
let bad = 0; const all = [...TEMKI, ...DELA.flatMap(d => d.ev), ...ZVONKI];
for (const h of [0, 100]) for (const r of [-100, 100]) for (const l of [0, 100]) for (const t of all) for (const o of t.opts) { const p = lib.odds(o, { h, r, l }, { late: 1, broken: 1 }); if (!(p.ok >= 0 && p.cops >= 0 && p.ok + p.cops <= 1.0001)) { bad++; console.log(t.n || t.who, o.t, p); } }
for (const t of TEMKI) if (!PLACES[t.a] || !PLACES[t.b]) bad++;
console.log('bad', bad);
const S0 = { h: 0, r: 0, l: 0 };
for (const t of TEMKI) console.log(t.n.padEnd(24), t.opts.map(o => { let m = 0; for (let i = 0; i < 4000; i++) { const r = lib.roll(o, S0, {}); m += r === 'cops' ? (Math.random() < .6 ? lib.amount(o.win[0]) : -6000) : lib.amount(r === 'win' ? o.win[0] : o.lose[0]); } return Math.round((m / 4000 - (t.cost || 0)) / 1000) + 'к'; }).join(' / '));
