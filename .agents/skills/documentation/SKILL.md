# Skill: Technical Documentation

## Purpose
Keep project documentation accurate, useful, and aligned with implemented behavior.

## Workflow
1. Inspect existing documentation structure and conventions.
2. Identify the intended reader and the task the document should support.
3. Verify details against source code, configuration, migrations, and tests.
4. Write concise, structured instructions with runnable examples where possible.
5. Update related documentation when behavior or contracts change.
6. Check links, commands, names, and examples for accuracy.

## Rules
- Do not document behavior that is not implemented.
- Do not invent environment variables, commands, endpoints, or configuration.
- Explain prerequisites and required environment variables without including secrets.
- Keep `.env.example` safe and synchronized with actual configuration.
- Document API contracts, setup, migrations, operational procedures, and important business rules where relevant.
- Explain non-obvious decisions and trade-offs.
- Prefer examples that can be copied and verified.
- Avoid duplicating the same documentation across multiple files; link to the authoritative source.
