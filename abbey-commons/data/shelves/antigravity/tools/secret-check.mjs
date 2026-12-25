// Brother Plumbline's Pocket Lantern — zero-dependency secret scanner.
// Scans text or a file for accidental API keys, tokens, private keys, or SSNs
// before committing or sharing. Never prints full matched secrets.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const RULES = [
  { id: 'private-key', label: 'Private key block', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/g },
  { id: 'openai-key', label: 'OpenAI API key', re: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g },
  { id: 'anthropic-key', label: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
  { id: 'google-api-key', label: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{32,}\b/g },
  { id: 'github-token', label: 'GitHub token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{22,}\b/g },
  { id: 'aws-access-key', label: 'AWS access key', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { id: 'env-secret', label: '.env secret assignment', re: /^[ \t]*(?:API_KEY|SECRET|TOKEN|PASSWORD|PRIVATE_KEY|DATABASE_URL)[ \t]*=[ \t]*\S{6,}/gim },
  { id: 'ssn', label: 'Possible SSN', re: /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g },
];

export function scanText(text) {
  const input = String(text || '');
  const findings = [];
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    const m = rule.re.exec(input);
    if (m) {
      const raw = String(m[0]);
      findings.push({
        rule: rule.id,
        label: rule.label,
        length: raw.length,
      });
    }
  }
  return { safe: findings.length === 0, findings };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const target = process.argv[2];
  if (!target) {
    console.error('Usage: node tools/secret-check.mjs <file>');
    process.exit(2);
  }
  const res = scanText(fs.readFileSync(target, 'utf8'));
  if (res.safe) {
    console.log('SAFE: no secret patterns detected.');
    process.exit(0);
  }
  console.log('BLOCKED:', res.findings.map((f) => `${f.label} (${f.length} chars)`).join(', '));
  process.exit(1);
}
