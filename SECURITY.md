# Security Policy

## Reporting a Vulnerability

Please **do not** open a public issue for security vulnerabilities. Report them privately via **Security → Report a vulnerability** (GitHub Security Advisories).

Never post passwords, API keys, recovery keys, pairing codes, real course data, or backup files in public issues, screenshots, or logs.

We aim to acknowledge reports within 72 hours and ship a fix or mitigation promptly for confirmed issues.

## Security Model & Scope

- **Encrypted vault:** Course data and files are encrypted at rest with AES-256-GCM (PBKDF2-HMAC-SHA256, 600,000 iterations). Native apps store credentials and API keys in Keychain (`ThisDeviceOnly`) / Keystore.
- **Loopback PWA bridge:** Listens strictly on `127.0.0.1` with a per-restart pairing code; upstream LMS requests require HTTPS (HTTP allowed only for local Ollama on `localhost`).
- **Backups:** Encrypted with a separate password and restored only to a clean installation, after the whole file has been checked. Biometric keys are never included.
- **Credential scope:** LMS credentials are bound to one origin, connector and profile. Credential headers and cookies are removed on cross-origin redirects, and an HTML page received in place of a file is rejected.
- **Diagnostics:** Events stay in memory on the device and are never sent. Only allowlisted fields are recorded.
- **Out of scope of the vault:** The optional CLI (`apps/cli`) stores files unencrypted, and an unlocked vault does not protect against a compromised device.
- **Dependency hygiene:** Run `pnpm audit --prod` before distributing builds.

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `main`  | Yes       |
