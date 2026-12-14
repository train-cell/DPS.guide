# Security Policy

## Reporting a Vulnerability

Please **do not** open a public issue for security vulnerabilities. Report them privately via **Security → Report a vulnerability** (GitHub Security Advisories).

Never post passwords, API keys, recovery keys, pairing codes, real course data, or backup files in public issues, screenshots, or logs.

We aim to acknowledge reports within 72 hours and ship a fix or mitigation promptly for confirmed issues.

## Security Model & Scope

- **Encrypted vault:** Course data and files are encrypted at rest with AES-256-GCM (PBKDF2-HMAC-SHA256, 600,000 iterations). Native apps store credentials and API keys in Keychain (`ThisDeviceOnly`) / Keystore.
- **Loopback PWA bridge:** Listens strictly on `127.0.0.1` with a per-restart pairing code; upstream LMS requests require HTTPS (HTTP allowed only for local Ollama on `localhost`).
- **Dependency hygiene:** Run `pnpm audit --prod` before distributing builds.

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `main`  | Yes       |
