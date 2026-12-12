// Génère src/styles/night.css (mode Nuit) à partir des feuilles du mode Jour.
// À relancer après toute modification de couleurs : npm run night
import { readFileSync, writeFileSync } from 'node:fs';
import postcss from 'postcss';

const dir = new URL('../src/styles/', import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), 'utf8');
const files = [...read('main.css').matchAll(/@import '\.\/(.+?)';/g)].map((m) => m[1]).filter((f) => !['night.css', 'theme.css'].includes(f));
const sheets = files.map((f) => postcss.parse(read(f)));

const tokens = {};
sheets.forEach((s) => s.walkRules(':root', (r) => r.walkDecls(/^--/, (d) => { tokens[d.prop] = d.value; })));
const resolve = (v) => v.replace(/var\((--[\w-]+)\)/g, (all, n) => (tokens[n] && /^(#|rgb)/.test(tokens[n]) ? tokens[n] : all));

function parse(c) {
  if (c === 'white') return [255, 255, 255, 1];
  if (c[0] === '#') {
    let h = c.slice(1);
    if (h.length < 6) h = [...h].map((x) => x + x).join('');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1);
  }
  const p = c.match(/[\d.]+/g).map(Number);
  return [p[0], p[1], p[2], p[3] ?? 1];
}
function hsl([r, g, b]) {
  [r, g, b] = [r / 255, g / 255, b / 255];
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const d = max - min; const l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
const out = (h, s, l, a) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%${a < 1 ? ` / ${a}` : ''})`;

function convert(color, kind) {
  const rgba = parse(color); const a = rgba[3]; const [h, s, l] = hsl(rgba);
  const neutral = l > 0.985 || s < 0.15 || (h > 195 && h < 250);
  if (kind === 'bg') {
    if (l <= 0.75) return color;
    if (a < 0.5 && l > 0.985) return color; // voile blanc sur fond sombre
    if (l > 0.985) return out(224, 0.42, 0.14, a);
    return neutral ? out(224, 0.45, 0.11, a) : out(h, 0.4, 0.17, a);
  }
  if (kind === 'border') {
    if (a < 0.4 && l < 0.4) return out(220, 0.45, 0.72, Math.min(1, a * 1.8).toFixed(2));
    if (l > 0.7 && a > 0.5) return out(222, 0.32, 0.24, a);
    return l < 0.3 ? out(221, 0.25, 0.48, a) : color;
  }
  if (l >= 0.62) return color; // texte déjà clair
  if (neutral) return out(219, 0.4, l < 0.3 ? 0.94 : 0.72, a);
  return out(h, Math.min(s, 0.75), 0.7, a);
}
const COLOR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|(?<![-\w])white(?![-\w])/g;
const kindOf = (p) => (/^background(-color|-image)?$/.test(p) ? 'bg' : /^(border|outline)/.test(p) && !/radius|width|style|offset|spacing|collapse/.test(p) ? 'border' : ['color', 'fill', 'stroke', '-webkit-text-fill-color', 'caret-color'].includes(p) ? 'text' : null);

const night = postcss.root();
function walk(from, to) {
  from.each((node) => {
    if (node.type === 'atrule' && ['media', 'supports'].includes(node.name)) {
      const at = postcss.atRule({ name: node.name, params: node.params });
      walk(node, at);
      if (at.nodes?.length) to.append(at);
    } else if (node.type === 'rule' && node.selector !== ':root') {
      // Sur un fond vert (accent), le texte foncé reste foncé.
      const onAccent = node.nodes.some((d) => kindOf(d.prop || '') === 'bg' && /var\(--gold(-bright)?\)|#3ddc97|#2bcb88/i.test(d.value) && !/gradient/.test(d.value));
      const decls = [];
      node.each((d) => {
        const kind = d.type === 'decl' && kindOf(d.prop);
        if (!kind) return;
        const value = onAccent && kind === 'text' ? d.value : resolve(d.value).replace(COLOR, (c) => convert(c, kind));
        decls.push(postcss.decl({ prop: d.prop, value, important: d.important }));
      });
      if (!decls.length) return;
      const selectors = node.selectors.map((s) => (/^(html|:root)/.test(s) ? s.replace(/^(html|:root)/, ':root[data-theme="night"]') : `:root[data-theme="night"] ${s}`));
      to.append(postcss.rule({ selectors, nodes: decls }));
    }
  });
}
sheets.forEach((s) => walk(s, night));
writeFileSync(new URL('night.css', dir), `/* FICHIER GÉNÉRÉ par scripts/build-night.mjs — ne pas modifier à la main. */\n${night.toString()}\n`);
