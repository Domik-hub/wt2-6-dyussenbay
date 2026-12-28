# Git submission - user review and commit plan
The A3 cloud source is based on the verified A2 tag a2-final (da593d2). No commits were fabricated or pushed. The laptop local a3 branch was created from that tag before disconnection. Apply the final ZIP source to that branch (do not replace .git, .env or .local-db). Review the actual diff; create meaningful commits yourself using your normal Git account. Suggested groups:
1. SQL schema and constraints - db/schema.sql.
2. Seed data - db/seed.sql.
3. Pool, environment and setup - db/pool.js db/setup.js .env.example package.json package-lock.json.
4. Replace trip repository - models/trips.repository.js services/trips.service.js and delete obsolete data/trips.json.
5. Destination repository and report - models/destinations.repository.js.
6. Reuse validation and database error handling - lib/schema.js middlewares/error-handler.js.
7. JSON API endpoints and controllers - controllers/api.controller.js routes/api.routes.js.
8. Wire database, shutdown and EJS pages - app.js server.js views/trips/list.ejs views/trips/show.ejs.
9. External API client, weather enrichment and cache - services/external.client.js.
10. Local PostgreSQL helper and ignore local secrets - db/local.js .gitignore.
11. Integration and unit tests - tests/.
12. Postman and documentation - postman/ README.md DEFENSE.md AI_USAGE.md COMMIT_PLAN.md.
Verify npm test, review and push a3 when ready, open and merge a PR to main, tag a3-final on the merged result, then submit repository link, that tag and the clean ZIP in LMS. The user must do or explicitly authorize these Git and submission actions. Do not commit .env, .local-db or node_modules.
