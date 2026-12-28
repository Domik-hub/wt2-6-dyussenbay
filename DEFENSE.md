# A3 defense notes - Travel Planner
## Start
On this Windows laptop: npm run db:local, npm run db:setup, npm start.
Open localhost:3002/trips. Use a separate PostgreSQL database.

## Walkthrough
1. GET /api/trips?limit=5 and take a valid id from data.
2. GET /api/trips/:id. The trip has an ordered destinations array.
3. Show models/trips.repository.js: one LEFT JOIN trips -> trip_destinations -> destinations; jsonb_agg groups related rows.
4. GET /api/trips/not-a-uuid -> 400. GET with a valid absent UUID -> 404.
5. POST a new trip. POST its first destination. Repeat visitOrder with a new name: 409. The new destination is rolled back. Test suite proves it with SELECT COUNT(*).
6. GET /api/reports/destinations - JOIN, GROUP BY, COUNT and SUM.
7. GET /api/trips/:id?include=external - Open-Meteo weather for first destination. Repeat the same weather query: the 10-minute Map cache avoids the second external call.

## Theory - simple answers
- Primary key identifies one row. Foreign key references a row in another table. UNIQUE prevents equal values for the selected columns.
- M:N is modelled with the link table trip_destinations. A trip can have many destinations and a destination can belong to many trips.
- RESTRICT prevents deletion while another row refers to it. CASCADE also deletes child rows; SET NULL removes the reference while keeping the row. Here RESTRICT protects itinerary history.
- A SQL injection happens when user text becomes part of SQL code. The query uses $1 etc so the database treats it as a value. Sort columns are identifiers and need a whitelist.
- ACID: Atomicity (all or nothing), Consistency (valid states), Isolation (transactions do not interfere incorrectly), Durability (committed changes persist).
- Index helps the database find or sort rows faster but costs storage and write work.
- INNER JOIN only keeps matched records; LEFT JOIN preserves trips even without destinations.
- External API is called on the backend so keys stay private and timeouts, errors, and cache are controlled in one place.
- 502 means an upstream failure. 504 means the upstream timed out. 500 is an unexpected error inside our own server.
- REST Countries v3.1 is deprecated; v5 needs a real key. Weather and exchange continue key-free.

Practice each step yourself before defense. AI assistance is disclosed in AI_USAGE.md.
