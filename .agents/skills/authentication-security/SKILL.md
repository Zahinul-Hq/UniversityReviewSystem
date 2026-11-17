# Skill: Authentication and Application Security

## Purpose
Design and implement authentication, session management, authorization, and security controls.

## Workflow
1. Identify assets, trust boundaries, actors, and threat scenarios.
2. Distinguish authentication from authorization.
3. Inspect existing session, cookie, password, and middleware implementations.
4. Define lifecycle behavior: signup, verification, login, logout, expiry, rotation, revocation, and recovery.
5. Implement using maintained libraries and established security practices.
6. Test both allowed and denied access paths, including edge cases.

## Rules
- Never store plaintext passwords or reversible password encryption.
- Use a maintained password-hashing library and an appropriate password-hashing algorithm such as Argon2id.
- Use cryptographically secure randomness for session identifiers and tokens.
- Store only what is necessary in sessions; protect session records and cookies.
- Configure cookies deliberately: `HttpOnly`, `Secure`, `SameSite`, path, domain, and expiry.
- Rotate session identifiers after authentication and privilege changes where appropriate.
- Enforce expiry and revocation on the server.
- Check authorization for every protected resource and action; do not rely on hidden UI controls.
- Prevent IDOR by checking ownership or explicit permissions.
- Consider CSRF for cookie-authenticated state-changing requests.
- Rate-limit login, verification, password reset, and other abuse-prone endpoints.
- Avoid account enumeration in authentication and recovery flows.
- Never log credentials, password hashes, session IDs, or tokens.
- Do not invent cryptographic primitives or roll custom token protocols.
- Explain security trade-offs when a requirement weakens a standard protection.

## Tests
Cover invalid credentials, expired/revoked sessions, missing authentication, insufficient permissions, ownership violations, brute-force controls, and relevant CSRF behavior.
