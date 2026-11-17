# Skill: TypeScript Development

## Purpose
Implement readable, type-safe TypeScript consistent with the repository.

## Workflow
1. Inspect `tsconfig`, package scripts, lint rules, and nearby code.
2. Reuse existing types, utilities, and conventions.
3. Define clear input and output contracts at module boundaries.
4. Implement the smallest complete behavior.
5. Run type checking, linting, tests, and build checks available.

## Rules
- Prefer strict typing; avoid `any`.
- Use `unknown` for untrusted or unknown values, then narrow safely.
- Avoid unjustified `as` assertions and non-null assertions.
- Give important exported functions explicit return types.
- Use descriptive names and one primary responsibility per function.
- Prefer `const`; avoid mutation of shared state.
- Handle promise rejection and asynchronous control flow deliberately.
- Do not leave floating promises.
- Validate runtime input; compile-time types do not validate HTTP payloads.
- Avoid overengineering generic types and utility abstractions.
- Follow existing module and import conventions.
- Do not suppress compiler errors without understanding and documenting the reason.

## Review checklist
- Are types accurate at runtime boundaries?
- Can null, undefined, and failure states occur?
- Are asynchronous failures handled?
- Are names and return types clear?
- Are assertions and generics genuinely necessary?
