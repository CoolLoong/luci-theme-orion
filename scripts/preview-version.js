import { readFileSync, writeFileSync } from 'node:fs';

const version = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim();
writeFileSync(new URL('../docs/version.js', import.meta.url), `const orionVersion = ${JSON.stringify(version)};\n`);
