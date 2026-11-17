# Skill: Testing and Verification

## Purpose
Verify externally observable behavior and prevent regressions.

## Workflow
1. Inspect the test framework, scripts, fixtures, and existing test conventions.
2. Identify acceptance criteria and important failure cases.
3. Choose unit, integration, or end-to-end coverage based on the boundary being tested.
4. Write tests that assert behavior rather than private implementation details.
5. Run the narrowest relevant tests, then broader checks when practical.
6. Report exact commands and outcomes.

## Rules
- Test normal, boundary, invalid, and failure scenarios.
- Test authorization denials as deliberately as successful access.
- Use isolated, deterministic test data.
- Avoid order-dependent tests and shared mutable fixtures.
- Clean up database state and external resources.
- Mock external systems at clear boundaries; do not mock the behavior under test.
- Add regression coverage for fixed defects.
- Never delete or weaken a failing test merely to obtain a green run.
- Never claim tests passed unless they were executed.
- If a test cannot run, state why and what remains unverified.

## Completion report
List tests and checks executed, their results, and any skipped or failing checks.
