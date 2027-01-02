// Compatibility with the existing Render build command, which scopes the
// API URL to this preparation step. Only write the public API origin.
const fs = require('node:fs');
const base = process.env.VITE_CFLOW_API_URL || process.env.CFLOW_API_URL;
if (base) {
  const url = new URL(base);
  if (url.protocol !== 'https:') throw new Error('Expected an HTTPS API URL');
  fs.appendFileSync('.env.production.local', '\nVITE_CFLOW_API_URL=' + url.origin + '\n');
}
