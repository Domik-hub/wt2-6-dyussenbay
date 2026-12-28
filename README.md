# Travel Planner - Assignment 3 (Variant 6)
Dyussenbay Damir, SE-2523

This is the A2 Express/EJS app with PostgreSQL storage for trips and itineraries. The A1 calculator and history pages still work; calculator history is separate from the three domain tables.

## Start
1. Install Node.js 24+ and PostgreSQL 14+.
2. Create a separate PostgreSQL database (for example travel_planner) and an account that owns it. Never use an existing class database.
3. `npm install`
4. Copy .env.example to .env and replace DATABASE_URL with your own connection string.
5. `npm run db:setup`
6. `npm start`. Open http://localhost:3000/trips.

### Optional portable Windows setup
After npm install, use npm run db:local to start a dedicated loopback-only PostgreSQL cluster in ignored .local-db/ and create an ignored .env with a random local password. Then npm run db:setup and npm start; the helper uses port 3002 so it does not conflict with A2. Stop the app with Ctrl+C and the database with npm run db:local:stop. Existing .env files are never overwritten. The helper is not required if PostgreSQL is already installed.

No real credentials go in Git. The one pg Pool is used by every repository and closes on SIGINT/SIGTERM. I chose pg instead of an ORM because SQL is visible and easy to explain at the defense.

## ER diagram

```mermaid
erDiagram
  TRIPS ||--o{ TRIP_DESTINATIONS : contains
  DESTINATIONS ||--o{ TRIP_DESTINATIONS : appears_in
  TRIPS {
    uuid id PK
    varchar title
    char country
    date start_date
    date end_date
    numeric budget
    text status
    timestamptz created_at
    timestamptz updated_at
  }
  DESTINATIONS {
    uuid id PK
    varchar name
    char country
    float latitude
    float longitude
    timestamptz created_at
  }
  TRIP_DESTINATIONS {
    uuid id PK
    uuid trip_id FK
    uuid destination_id FK
    int visit_order
    int nights
    timestamptz created_at
  }
```

A trip has many link rows (1:N). A destination has many link rows (1:N). Therefore trips and destinations are M:N. The link keeps visit order and nights. RESTRICT on both foreign keys avoids silently deleting itinerary history. A trip with a recorded visit cannot be deleted: HTTP 409. The database rejects duplicate trip title/country/start date, duplicate destination name/country, repeated visit order and repeated trip/destination pair. These are useful UNIQUE rules rather than duplicate IDs alone.

CHECK constraints protect dates, budget, status, country format, latitude/longitude, order and nights. Indexes cover the two foreign keys, title, country and status. Title/country searches currently use case-insensitive substring matching; ordinary B-tree indexes primarily help sorting/exact lookups, not arbitrary middle-substring searches.

## API

| Method | Path | Meaning |
|---|---|---|
| GET | /api/trips?q=&status=&sort=&order=&page=&limit= | data + meta, limit <= 50 |
| GET | /api/trips/:id | trip and ordered destinations in one JOIN |
| POST | /api/trips | create; 201 + Location |
| PUT | /api/trips/:id | replace editable fields |
| DELETE | /api/trips/:id | 204 or 409 if referenced |
| GET | /api/trips/:id/destinations | itinerary array |
| POST | /api/trips/:id/destinations | create/link a destination; transaction |
| GET | /api/reports/destinations?from=&to= | visits and nights per destination |
| GET | /api/external/country?q=KZ | optional authenticated REST Countries v5 |
| GET | /api/external/weather?latitude=51.1&longitude=71.4 | rounded current weather |
| GET | /api/external/exchange?q=USD&amount=10 | rate and amount in KZT |
| GET | /api/trips/:id?include=external | weather enrichment for the first destination; optional country data |
| GET | /api/calculate | existing A1 calculator |
| GET/DELETE | /api/history | existing calculator history |

Trip example: `{"title":"Weekend","country":"KZ","startDate":"2027-01-10","endDate":"2027-01-12","budget":50000,"status":"planned"}`.

New destination: `{"name":"Burabay","country":"KZ","latitude":53.08,"longitude":70.31,"visitOrder":1,"nights":2}`. Or send an existing destinationId with visitOrder and nights. Inserting a new destination and its itinerary row runs in one transaction. First lock the trip with SELECT FOR UPDATE; then INSERT destination; then INSERT link. Try the same visitOrder with a new destination name to cause a UNIQUE violation. ROLLBACK removes the new destination too. Existing destination linking uses the same transaction.

## Report SQL

```sql
SELECT d.id,d.name,d.country,COUNT(td.id)::int AS visits,
       COALESCE(SUM(td.nights),0)::int AS nights
FROM destinations d
JOIN trip_destinations td ON d.id=td.destination_id
JOIN trips t ON t.id=td.trip_id
WHERE ($1::date IS NULL OR t.start_date >= $1::date)
  AND ($2::date IS NULL OR t.start_date <= $2::date)
GROUP BY d.id,d.name,d.country
ORDER BY visits DESC,d.name;
```

All user values are parameters, not concatenated strings. ORDER BY columns come from a whitelist because $1 cannot represent a column identifier. The error middleware handles PostgreSQL codes 23505 (409), 23503 (409 or 400), 23514 (400), 22P02 (400). PostgreSQL 19 also sends 23001 for RESTRICT, mapped to 409. Raw DB error messages are logged server-side, not returned.

## External APIs
Open-Meteo returns rounded temperature/wind and weather code. ExchangeRate-API returns rates and the amount converted to KZT. Both work without keys, and the detail endpoint enriches a saved trip using the coordinates of its first destination. REST Countries v3.1 has been shut down; the maintained v5 requires a real bearer API key (optional COUNTRIES_API_KEY in .env). See https://restcountries.com/docs/countries/legacy-api-deprecation. The optional country route returns a safe 502 while unconfigured, and the country enrichment is omitted. With a real key, it returns name, capital, currencies, languages, population and computed density. No key is required for the two other APIs or weather enrichment. Base URLs are configurable in .env. All requests are server-side, use global fetch, a 5-second timeout and response.ok. Only successful responses are cached 10 minutes. A repeated identical lookup does not make another upstream request.

## Tests and Postman
Import postman/travel-planner.postman_collection.json and postman/local.postman_environment.json. The saved baseUrl is 3002 for the Windows helper; change it to 3000 if using .env.example. Set countryExpectedStatus=200 only if a working REST Countries key is configured. Run requests in order; a newly created id is saved in a collection variable. Each request has status and shape assertions. For the upstream error case, run a second instance against the same dedicated test database with PORT=3001 and WEATHER_API_URL=http://127.0.0.1:1 (different terminal); the Postman failureBaseUrl points to it. The client cannot choose upstream URLs because that would be unsafe.

`npm test` runs calculator and HTTP page tests plus an isolated PostgreSQL integration suite using the embedded-postgres development package. The production app still uses normal PostgreSQL and pg. Integration tests verify real SQL, rollback, all response types, and deterministic external failure/cache with a local stub. A live public upstream depends on network availability.
