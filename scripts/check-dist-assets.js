import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
if (!fs.existsSync(distDir)) {
  console.error('dist/ does not exist. Run `npm run build` first.');
  process.exit(1);
}

const failures = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.name !== 'stats.html') {
      checkFile(full);
    }
  }
}

function checkFile(file) {
  const rel = path.relative(distDir, file);
  const ext = path.extname(file);
  if (!['.html', '.css', '.js', '.webmanifest', '.json'].includes(ext)) return;
  const text = fs.readFileSync(file, 'utf8');
  if (ext === '.html') {
    const match = text.match(/(?:src|href)\s*=\s*["']https?:\/\//i);
    if (match) failures.push(`${rel}: external ${match[0]}`);
  }
  if (ext === '.css') {
    const match = text.match(/(?:url\(\s*["']?|@import\s+["'])https?:\/\//i);
    if (match) failures.push(`${rel}: external ${match[0]}`);
  }
  if (ext === '.js' || ext === '.webmanifest' || ext === '.json') {
    const match = text.match(/https?:\/\/(?:cdn\.tailwindcss\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)/i);
    if (match) failures.push(`${rel}: external ${match[0]}`);
  }
}

walk(distDir);
if (failures.length) {
  console.error('External runtime asset URLs found in dist/:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('No external runtime asset URLs found in dist/.');
