// Confere se as skills locais em .claude/skills/ batem com .claude/skills-manifest.json.
// Uso: node .claude/skills-check.mjs [--write]   (--write regrava o manifesto com os hashes atuais)
// Não instala nem baixa nada: só lê arquivos locais.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const claudeDir = fileURLToPath(new URL('.', import.meta.url));
const manifestPath = join(claudeDir, 'skills-manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]);
}

// Hash estável: caminhos relativos ordenados + conteúdo, ignorando diferenças de fim de linha.
function treeHash(dir) {
  const h = createHash('sha256');
  for (const f of files(dir).sort()) {
    h.update(relative(dir, f).split(sep).join('/') + '\0');
    h.update(readFileSync(f).toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
  }
  return h.digest('hex');
}

const write = process.argv.includes('--write');
let bad = 0;
for (const [name, info] of Object.entries(manifest.skills)) {
  const dir = join(claudeDir, 'skills', name);
  if (!existsSync(dir)) { console.log(`FALTA  ${name}`); bad++; continue; }
  const actual = treeHash(dir);
  if (write) { info.sha256 = actual; console.log(`GRAVOU ${name}`); }
  else if (actual === info.sha256) console.log(`OK     ${name}`);
  else { console.log(`DIFERE ${name}`); bad++; }
}
if (write) writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
process.exit(bad ? 1 : 0);
