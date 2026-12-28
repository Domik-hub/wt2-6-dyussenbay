CREATE TABLE IF NOT EXISTS trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title varchar(200) NOT NULL CHECK (length(trim(title)) > 0),
  country char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date),
  budget numeric(14,2) NOT NULL CHECK (budget >= 0),
  status text NOT NULL CHECK (status IN ('planned','ongoing','done')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(title, country, start_date)
);
CREATE TABLE IF NOT EXISTS destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL CHECK (length(trim(name)) > 0),
  country char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  latitude double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision CHECK (longitude BETWEEN -180 AND 180),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(name, country)
);
CREATE TABLE IF NOT EXISTS trip_destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE RESTRICT,
  destination_id uuid NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  visit_order integer NOT NULL CHECK (visit_order > 0),
  nights integer NOT NULL CHECK (nights >= 0 AND nights <= 365),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(trip_id, visit_order),
  UNIQUE(trip_id, destination_id)
);
CREATE INDEX IF NOT EXISTS trips_title_idx ON trips(title);
CREATE INDEX IF NOT EXISTS trips_country_idx ON trips(country);
CREATE INDEX IF NOT EXISTS trips_status_idx ON trips(status);
CREATE INDEX IF NOT EXISTS trip_destinations_trip_idx ON trip_destinations(trip_id);
CREATE INDEX IF NOT EXISTS trip_destinations_destination_idx ON trip_destinations(destination_id);
