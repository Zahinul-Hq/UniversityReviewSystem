# Skill: Software Design

## Purpose
Turn requirements into a clear, minimal, maintainable design that fits the existing project.

## Workflow
1. Restate the problem as observable behavior and acceptance criteria.
2. Identify actors, inputs, outputs, business rules, constraints, and failure cases.
3. Inspect the existing modules and trace the current data flow.
4. Identify affected boundaries: API, application logic, domain rules, persistence, and external services.
5. Compare the simplest viable design with alternatives.
6. Record important trade-offs and assumptions.
7. Define implementation steps and verification criteria before coding.

## Design rules
- Apply SOLID, DRY, KISS, and YAGNI pragmatically.
- Prefer cohesive modules and explicit dependencies.
- Keep business rules independent of transport and persistence details where useful.
- Avoid speculative abstractions and patterns without a concrete use case.
- Do not add layers that merely pass data through.
- Consider failure modes, concurrency, security, observability, and data integrity.
- Preserve existing contracts unless a change is required and authorized.

## Deliverable
Provide a concise design containing requirements, affected components, data flow, key decisions, risks, and test strategy. Do not implement until the design is sufficiently clear for the task.
