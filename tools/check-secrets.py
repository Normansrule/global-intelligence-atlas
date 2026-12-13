#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# Global Intelligence Atlas v2.47: a local check for strings that look like keys or tokens, run before every push and in CI,
# so GitHub push protection never has to stop a release. It covers the common key shapes (cloud, code hosting, chat,
# AI providers, private keys) and the shape behind the v2.46 block: a 32-character run of letters and digits within a
# few hundred characters after an AI provider's name (a vendored library's class name matched GitHub's Mistral AI rule).
# Usage: python3 tools/check-secrets.py [files...]   (default: every file git tracks or would add)
import re, subprocess, sys

PATTERNS = [
    ('AWS access key', re.compile(r'\b(?:AKIA|ASIA)[0-9A-Z]{16}\b')),
    ('GitHub token', re.compile(r'\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})')),
    ('GitLab token', re.compile(r'\bglpat-[A-Za-z0-9_-]{20}\b')),
    ('Google API key', re.compile(r'\bAIza[0-9A-Za-z_-]{35}\b')),
    ('Slack token', re.compile(r'\bxox[abposr]-[A-Za-z0-9-]{10,}')),
    ('OpenAI or Anthropic key', re.compile(r'\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}')),
    ('Hugging Face token', re.compile(r'\bhf_[A-Za-z0-9]{34}\b')),
    ('Stripe key', re.compile(r'\b[rs]k_live_[A-Za-z0-9]{20,}')),
    ('Private key', re.compile(r'-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY')),
    ('32 characters after an AI provider name (GitHub Mistral AI rule shape)',
     re.compile(r'(?i:mistral|cohere|groq|deepseek|perplexity)[^\n]{0,300}?(?<![A-Za-z0-9_$\\])([A-Za-z0-9]{32})(?![A-Za-z0-9_$])')),
]
SKIP = re.compile(r'\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|mp3|ogg|wav|mp4|webm|zip|gz|wasm|glb|pdf|bin|onnx)$', re.I)

def files():
    if len(sys.argv) > 1: return sys.argv[1:]
    out = subprocess.run(['git', 'ls-files', '-co', '--exclude-standard'], capture_output=True, text=True, check=True).stdout
    return [f for f in out.splitlines() if f]

bad = 0
for f in files():
    if SKIP.search(f) or f == 'tools/check-secrets.py': continue
    try: text = open(f, encoding='utf-8', errors='ignore').read()
    except (IsADirectoryError, FileNotFoundError): continue
    for name, rx in PATTERNS:
        for m in rx.finditer(text):
            line = text.count('\n', 0, m.start()) + 1; tok = m.group(m.lastindex or 0)
            print(f'FAIL {f}:{line} {name}: {tok[:6]}…'); bad += 1
print(f'Secret check: {"clean" if not bad else f"{bad} possible secret(s)"}')
sys.exit(1 if bad else 0)
