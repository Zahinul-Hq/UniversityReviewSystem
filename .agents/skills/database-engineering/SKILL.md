# Skill: Database Engineering (PostgreSQL)

## Purpose
Design, query, and evolve a relational schema safely.

## Workflow
1. Inspect the current schema, migrations, ORM configuration, and query patterns.
2. Identify entities, attributes, cardinalities, ownership, and integrity rules.
3. Define primary keys, foreign keys, nullability, uniqueness, and check constraints.
4. Identify query patterns before adding indexes.
5. Plan migration and data backfill behavior.
6. Implement using the project's established database tooling.
7. Verify migrations and test transactional and failure behavior.

## Rules
- Use migrations for schema changes.
- Enforce critical invariants with database constraints where practical.
- Use transactions for multi-step operations that must be atomic.
- Parameterize SQL and use safe ORM query APIs.
- Avoid N+1 queries and unbounded collection reads.
- Select only required columns.
- Add indexes based on real query predicates, joins, ordering, and measured needs.
- Avoid redundant stored data unless justified by performance or domain requirements.
- Define deletion behavior explicitly for relationships.
- Consider concurrent writes and race conditions; use constraints and appropriate transaction/isolation strategies.
- Never destructively alter or delete production data without explicit authorization and a reviewed migration plan.
- Do not assume an ORM feature or migration command exists; inspect the installed version and project configuration.

## Deliverable
For schema work, explain entities, relationships, constraints, indexes, and migration impact. For query work, explain expected behavior and relevant performance considerations.
