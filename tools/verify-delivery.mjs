// Local release checks. Browser/network behaviour and screenshot provenance require a real Chrome run.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { inflateSync } from 'node:zlib';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const GAME = join(ROOT, 'game');
const MAX_SHOT = 256 * 1024;
const CAPS = { game_max_files: 993, game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000, screenshots: { max: 4, max_bytes: MAX_SHOT }, text_max_bytes: 160 * 1024 };
const KIT_VENDOR = 'dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129';

function readKit() {
  const path = join(ROOT, 'vendor', 'makefun-game.ts');
  assert(lstatSync(path).isFile(), 'vendor must be a plain file');
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), KIT_VENDOR, 'kit vendor SHA-256');
  console.log('PASS vendor matches kit SHA-256');
  return import('../vendor/makefun-game.ts');
}

function verifyAssets(kit) {
  const game = kit.readGameTree(GAME, CAPS);
  const files = new Set(game.files.map(row => row.path));
  assert(files.has('index.html'), 'missing game/index.html');
  assert(lstatSync(join(GAME, 'index.html')).size <= 1024 * 1024, 'index.html exceeds 1 MiB');
  let references = 0, scripts = 0;
  function reference(raw, from) {
    references++;
    const url = raw.trim();
    if (/^data:/i.test(url)) return;
    const path = decodeURIComponent(url.split(/[?#]/, 1)[0]);
    assert(path && !path.includes('\\') && !/[\u0000-\u001f]/.test(path), from + ': invalid file reference');
    const child = kit.resolveGamePath(path, from);
    assert(child && files.has(child), from + ': missing, absolute or non-local reference');
  }
  function classic(code, label) {
    new Script(code, { filename: label }); // Rejects ES-module-only syntax; does not execute the source.
    assert(!/\b(?:import\s*\(|fetch\s*\(|importScripts\s*\(|new\s+(?:WebSocket|Worker|SharedWorker|XMLHttpRequest|EventSource)\b|serviceWorker\s*\.\s*register\s*\()/.test(code),
      label + ': runtime loader/network API outside this classic-script game design');
    scripts++;
  }
  function css(code, label) {
    const body = code.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of body.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi)) {
      reference(match[1] ?? match[2] ?? match[3], label);
    }
    for (const match of body.matchAll(/@import\s+["']([^"']+)["']/gi)) reference(match[1], label);
  }
  for (const from of files) {
    if (!/\.(?:js|mjs|css|html)$/i.test(from)) continue;
    const text = readFileSync(join(GAME, from), 'utf8');
    if (/\.m?js$/i.test(from)) { classic(text, from); continue; }
    if (/\.css$/i.test(from)) { css(text, from); continue; }
    const facts = kit.htmlFacts(text);
    assert.equal(facts.importMaps.length, 0, from + ': no module import maps for file:// distribution');
    assert(!/<(?:base|object|embed)\b|\bsrcset\s*=|http-equiv\s*=\s*["']?refresh/i.test(text),
      from + ': unsupported implicit resource loader');
    for (const s of facts.scripts) {
      assert(!s.type || /^(?:text|application)\/javascript$/i.test(s.type), from + ': not a classic script');
      if (s.src === null) classic(s.text, from + ' inline');
      else { assert(!/^\s*data:/i.test(s.src), from + ': scripts must be reviewable game files'); reference(s.src, from); }
    }
    for (const l of facts.links) reference(l.href, from);
    for (const r of facts.resources) reference(r.src, from);
    for (const match of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) css(match[1], from);
    for (const match of text.matchAll(/\bstyle\s*=\s*(["'])(.*?)\1/gis)) css(match[2], from);
  }
  console.log(`PASS assets: ${game.count} entries, ${game.totalBytes} bytes, ${references} static references, ${scripts} classic scripts`);
}

function checkDimensions(w, h, name) {
  assert(Math.max(w, h) <= 1280 && Math.min(w, h) >= 480, name + ': dimensions outside gate');
  return [w, h];
}
function crc32(data) {
  let c = -1;
  for (const byte of data) {
    c ^= byte;
    for (let b = 0; b < 8; b++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ -1) >>> 0;
}
function png(bytes, name) {
  assert(bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')), name + ': wrong PNG signature');
  let pos = 8, size, chunks = 0, end = false;
  const imageData = [];
  while (pos + 12 <= bytes.length) {
    const n = bytes.readUInt32BE(pos), type = bytes.toString('ascii',pos+4,pos+8);
    assert(pos + 12 + n <= bytes.length, name + ': truncated PNG chunk');
    assert.equal(crc32(bytes.subarray(pos+4,pos+8+n)), bytes.readUInt32BE(pos+8+n), name + ': PNG CRC mismatch');
    if (!chunks) {
      assert(type === 'IHDR' && n === 13, name + ': missing PNG header');
      size = checkDimensions(bytes.readUInt32BE(pos+8), bytes.readUInt32BE(pos+12), name);
    } else assert(type !== 'IHDR', name + ': duplicate PNG header');
    if (type === 'IDAT') imageData.push(bytes.subarray(pos+8,pos+8+n));
    pos += n + 12; chunks++;
    if (type === 'IEND') { assert.equal(n, 0); end = true; break; }
  }
  assert(end && pos === bytes.length && imageData.length, name + ': incomplete PNG');
  assert(inflateSync(Buffer.concat(imageData), {maxOutputLength:16*1024*1024}).length, name + ': empty PNG data');
  return size;
}
function jpeg(bytes, name) {
  assert(bytes.length >= 4 && bytes.readUInt16BE(0) === 0xffd8, name + ': missing JPEG SOI');
  let at = 2, size, scans = 0, inScan = false;
  while (at < bytes.length) {
    if (inScan) {
      at = bytes.indexOf(0xff, at);
      assert(at >= 0, name + ': unfinished entropy data');
    }
    assert.equal(bytes[at++], 0xff, name + ': expected JPEG marker');
    while (bytes[at] === 0xff) at++;
    const marker = bytes[at++];
    if (inScan && (marker === 0 || (marker >= 0xd0 && marker <= 0xd7))) continue;
    inScan = false;
    if (marker === 0xd9) {
      assert(at === bytes.length && size && scans, name + ': incomplete JPEG or trailing bytes');
      return size;
    }
    assert(marker !== 0xd8 && at + 2 <= bytes.length, name + ': bad JPEG segment');
    const n = bytes.readUInt16BE(at);
    assert(n >= 2 && at + n <= bytes.length, name + ': truncated JPEG segment');
    if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
      assert(n >= 8, name + ': invalid JPEG frame');
      size = checkDimensions(bytes.readUInt16BE(at+5), bytes.readUInt16BE(at+3), name);
    }
    if (marker === 0xda) { scans++; inScan = true; }
    at += n;
  }
  assert.fail(name + ': missing JPEG EOI');
}

function verifyShots() {
  const dir = join(ROOT,'screenshots');
  assert(lstatSync(dir).isDirectory(), 'screenshots must be a plain directory');
  const names = readdirSync(dir).sort();
  assert(names.length >= 3 && names.length <= 4, `screenshots: expected 3–4 real captures, found ${names.length}`);
  for (const name of names) {
    assert(name.length <=128 && /^[a-zA-Z0-9_][a-zA-Z0-9._-]*\.(?:png|jpe?g)$/i.test(name), 'invalid screenshot name');
    const st = lstatSync(join(dir,name));
    assert(st.isFile() && st.size <= MAX_SHOT && st.size > 0, name + ': not a regular image under 256 KiB');
    const data = readFileSync(join(dir,name));
    const [w,h] = /\.png$/i.test(name) ? png(data,name) : jpeg(data,name);
    console.log(`PASS image structure: ${name} ${w}×${h}, ${st.size} bytes`);
  }
}

function entries(root) {
  const byPath = new Map();
  function walk(dir) {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir,name), rel = relative(root,path), st = lstatSync(path);
      assert(st.isFile() || st.isDirectory(), rel + ': not a regular file/directory');
      byPath.set(rel, st.isDirectory() ? null : readFileSync(path));
      if (st.isDirectory()) walk(path);
    }
  }
  walk(root);
  return byPath;
}
function compare(a,b,what) {
  assert.deepEqual([...a.keys()].sort(), [...b.keys()].sort(), what + ': entry names');
  for (const [rel,data] of a) {
    const other = b.get(rel);
    assert(data === null ? other === null : Buffer.isBuffer(other) && data.equals(other), what + ': different bytes at ' + rel);
  }
}

function verifyOutput(kit) {
  const temp = mkdtempSync(join(tmpdir(),'gloamtide-check-'));
  try {
    assert.equal(relative(ROOT,temp).split(sep)[0], '..', 'temporary build must be outside repository');
    let first;
    for (let pass=1; pass<=2; pass++) {
      const dir = mkdtempSync(join(temp,'empty-'));
      const r = spawnSync(process.execPath, [join(ROOT,'main.ts')], {
        cwd: ROOT, env: {...process.env, MAKEFUN_OUTPUT_DIR:dir}, timeout:10000, stdio:'pipe'
      });
      assert(r.status === 0, 'main.ts failed during build ' + pass + (r.signal ? ' ('+r.signal+')' : ''));
      assert.deepEqual(readdirSync(dir).sort(), ['dossier.json','game','screenshots']);
      const out = entries(dir);
      compare(entries(GAME),entries(join(dir,'game')),'game copy');
      compare(entries(join(ROOT,'screenshots')),entries(join(dir,'screenshots')),'screenshot copy');
      const dossier = out.get('dossier.json');
      assert(dossier && dossier.length <= 1.5*1024*1024, 'dossier exceeds 1.5 MiB');
      assert(dossier.equals(Buffer.from(kit.buildDossier(dir,CAPS))), 'dossier differs from independent kit build');
      assert(out.size<=1000 && [...out.values()].reduce((s,d)=>s+(d?.length??0),0)<=64*1024*1024,'total output exceeds cap');
      if (first) compare(first,out,'repeat build'); else first = out;
    }
    console.log('PASS two actual main.ts builds; full output trees byte-identical, copies and rebuilt dossier match');
  } finally { rmSync(temp,{recursive:true,force:true}); }
}

try {
  const args = process.argv.slice(2);
  assert(!args.length || (args.length === 1 && args[0] === '--assets-only'), 'usage: node tools/verify-delivery.mjs [--assets-only]');
  const kit = await readKit();
  verifyAssets(kit);
  if (!args.length) { verifyShots(); verifyOutput(kit); }
} catch (e) {
  console.error('FAIL:', e.message);
  process.exitCode = 1;
}
