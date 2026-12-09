'use strict';

const fs = require('node:fs');
const path = require('node:path');

const serverRoot = path.resolve(__dirname, '..');
const pkgPath = path.join(serverRoot, 'package.json');
const outDir = path.join(serverRoot, 'src', 'generated');
const outPath = path.join(outDir, 'version.ts');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
if (typeof pkg.version !== 'string' || !pkg.version.trim()) {
  throw new Error(`Invalid or missing "version" in ${pkgPath}`);
}

const version = pkg.version.trim();
const content =
  `// Auto-generated from server/package.json by scripts/generate-version.js. Do not edit manually.\n` +
  `export const SERVER_VERSION = ${JSON.stringify(version)};\n`;

fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(outPath) || fs.readFileSync(outPath, 'utf8') !== content) {
  fs.writeFileSync(outPath, content, 'utf8');
}
