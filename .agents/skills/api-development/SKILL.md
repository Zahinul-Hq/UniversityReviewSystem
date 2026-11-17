# Skill: REST API Development with Node.js and Express

## Purpose
Build predictable, secure, maintainable HTTP APIs.

## Workflow
1. Inspect existing routes, middleware order, controllers, services, validators, and error handling.
2. Define endpoint purpose, method, path, authorization, request schema, response schema, and status codes.
3. Validate all external input at the boundary.
4. Keep HTTP translation separate from business rules.
5. Implement consistent errors and bounded collection queries.
6. Test success, validation, authentication, authorization, and failure paths.
7. Update API documentation when contracts change.

## Rules
- Use HTTP methods and status codes according to their semantics.
- Keep route definitions focused on wiring middleware and handlers.
- Keep controllers focused on HTTP concerns.
- Put business rules in application/service modules.
- Keep persistence details out of controllers.
- Validate path, query, header, and body input.
- Do not trust client-supplied user IDs or permission claims.
- Use a consistent response and error format.
- Do not expose internal database models or sensitive fields by default.
- Paginate and bound collection endpoints.
- Avoid leaking stack traces and internal errors to clients.
- Make duplicate-request and idempotency behavior explicit where relevant.
- Respect middleware order and asynchronous error propagation in the installed Express version.

## Deliverable
Document the endpoint contract, authorization rules, validation behavior, status codes, and tests.
