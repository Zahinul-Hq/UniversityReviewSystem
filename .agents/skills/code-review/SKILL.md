# Skill: Code Review

## Purpose
Find correctness, security, reliability, and maintainability problems before changes are accepted.

## Workflow
1. Read the task requirements and acceptance criteria.
2. Inspect the complete diff and relevant surrounding code.
3. Trace affected data flows and callers.
4. Check error paths, authorization, validation, and persistence behavior.
5. Review tests and run relevant checks when possible.
6. Report findings by severity with file and line references.

## Review priorities
1. Data loss, security vulnerabilities, authorization bypass, and broken integrity.
2. Incorrect behavior, race conditions, and unhandled failures.
3. API or schema compatibility regressions.
4. Performance problems with credible impact.
5. Maintainability issues that materially increase future change risk.
6. Style issues only when they reduce consistency or readability.

## Rules
- Report actionable findings, not vague preferences.
- Explain the triggering scenario and likely impact.
- Distinguish confirmed defects from questions or assumptions.
- Do not request abstractions solely because they are fashionable.
- Do not report issues unrelated to the change unless they block safe completion.
- Verify line references against the current diff.
- If no material issue is found, say so and mention what was not verified.
