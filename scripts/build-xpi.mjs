import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outputDir = path.join(root, '.output');
const zipFile = path.join(outputDir, 'tabpilot-0.1.0-firefox.zip');
const xpiFile = path.join(outputDir, 'tabpilot-0.1.0.xpi');

if (!fs.existsSync(zipFile)) {
  console.error(`Error: Expected Firefox zip file at ${zipFile}. Please run "npm run zip:firefox" first.`);
  process.exit(1);
}

fs.copyFileSync(zipFile, xpiFile);
const stats = fs.statSync(xpiFile);
console.log(`Successfully generated Firefox .xpi extension:`);
console.log(`  Path: ${xpiFile}`);
console.log(`  Size: ${(stats.size / 1024).toFixed(2)} KB`);

