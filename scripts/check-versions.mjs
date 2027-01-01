#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'));

const packageJson = readJson('package.json');
const packageLock = readJson('package-lock.json');
const tauriConfig = readJson('src-tauri/tauri.conf.json');
const cargoToml = readFileSync(join(root, 'src-tauri/Cargo.toml'), 'utf8');
const cargoLock = readFileSync(join(root, 'src-tauri/Cargo.lock'), 'utf8');

const cargoPackageSection = cargoToml.match(/^\[package\]([\s\S]*?)(?=^\[)/m)?.[1] ?? '';
const cargoName = cargoPackageSection.match(/^name\s*=\s*"([^"]+)"/m)?.[1];
const cargoVersion = cargoPackageSection.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
const cargoLicense = cargoPackageSection.match(/^license\s*=\s*"([^"]+)"/m)?.[1];
const cargoLockPackage = [...cargoLock.matchAll(/\[\[package\]\]\nname = "([^"]+)"\nversion = "([^"]+)"/g)]
  .find((match) => match[1] === cargoName);

const versions = {
  'package.json': packageJson.version,
  'package-lock.json': packageLock.version,
  'package-lock.json packages[""]': packageLock.packages?.['']?.version,
  'src-tauri/tauri.conf.json': tauriConfig.version,
  'src-tauri/Cargo.toml': cargoVersion,
  'src-tauri/Cargo.lock': cargoLockPackage?.[2],
};

const licenseFileExists = existsSync(join(root, 'LICENSE'));
const licenseMatches = Boolean(packageJson.license) && cargoLicense === packageJson.license && licenseFileExists;

const mismatches = Object.entries(versions).filter(([, version]) => version !== packageJson.version);
if (mismatches.length > 0 || cargoName !== packageJson.name || !licenseMatches) {
  console.error('Version, package name or license mismatch:');
  for (const [file, version] of Object.entries(versions)) {
    console.error(`  ${file}: ${version ?? 'missing'} (expected ${packageJson.version})`);
  }
  if (cargoName !== packageJson.name) {
    console.error(`  src-tauri/Cargo.toml package name: ${cargoName ?? 'missing'} (expected ${packageJson.name})`);
  }
  if (!licenseMatches) {
    console.error(`  package.json license: ${packageJson.license ?? 'missing'}`);
    console.error(`  src-tauri/Cargo.toml license: ${cargoLicense ?? 'missing'}`);
    console.error(`  LICENSE file: ${licenseFileExists ? 'present' : 'missing'}`);
  }
  process.exit(1);
}

console.log(`Version ${packageJson.version} and license ${packageJson.license} match in all app manifests.`);
