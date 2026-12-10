#!/bin/sh
# Write OPENROUTER_API_KEY from the project's .env into the app's Secrets.plist (git-ignored).
# Optional: you can instead paste the key into the app's Settings after installing.
# Quotes and an `export ` prefix are stripped; the Resources directory is created if it is missing.
set -e
cd "$(dirname "$0")"
ENV_FILE="${1:-../.env}"
OUT="${2:-JevPhoto/JevPhoto/Resources/Secrets.plist}"
[ -f "$ENV_FILE" ] || { echo "No .env in the project root. Copy .env.example to .env and add your OpenRouter key."; exit 1; }

node - "$ENV_FILE" "$OUT" <<'JS'
const fs = require('fs');
const path = require('path');
const { readDotenvValue, xmlEscape } = require('../tools/env');
const envFile = process.argv[2];
const out = process.argv[3];
const value = readDotenvValue(fs.readFileSync(envFile, 'utf8'), 'OPENROUTER_API_KEY');
if (!value) {
  console.error('OPENROUTER_API_KEY is empty in ' + envFile);
  process.exit(1);
}
const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>OPENROUTER_API_KEY</key><string>${xmlEscape(value)}</string></dict></plist>
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, plist);
console.log('Wrote ' + out + ' (key prefix ' + value.slice(0, 8) + '…)');
JS
