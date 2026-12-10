// Read one assignment from a .env file. Used by the Node scripts (tools/capability/run.js)
// and by ios/gen-secrets.sh, so a quoted or `export`ed key reaches Jev the same way on both.
//
//   OPENROUTER_API_KEY=sk-or-v1-abc
//   export OPENROUTER_API_KEY="sk-or-v1-abc"   # quotes are not part of the key
// A later non-empty assignment wins. A `#` comment is ignored, including one after an unquoted value.
function readDotenvValue(text, name) {
  const body = String(text).replace(/^\uFEFF/, '');
  const re = new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=\\s*(.*)$`);
  let value = null;
  for (const line of body.split(/\n/)) {
    const m = line.replace(/\r$/, '').match(re);
    if (!m) continue;
    const v = unquote(m[1].trim());
    if (v) value = v;
  }
  return value;
}

// Drop one matching pair of quotes. An unclosed quote is left as written.
// Unquoted values lose a trailing ` # comment`.
function unquote(raw) {
  if (raw.startsWith('"')) {
    let out = '';
    for (let i = 1; i < raw.length; i++) {
      const c = raw[i];
      if (c === '\\' && i + 1 < raw.length) { out += raw[i + 1]; i++; continue; }
      if (c === '"') return out;
      out += c;
    }
    return raw;
  }
  if (raw.startsWith("'")) {
    const end = raw.indexOf("'", 1);
    if (end >= 0) return raw.slice(1, end);
    return raw;
  }
  const hash = raw.search(/\s+#/);
  return (hash >= 0 ? raw.slice(0, hash) : raw).trim();
}

function xmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = { readDotenvValue, xmlEscape };
