-- Traffic source of a partial order (fbclid, fbc, gclid, ttclid, utm_*, landing_url ...), copied onto the order when it is confirmed
ALTER TABLE partial_orders ADD COLUMN IF NOT EXISTS tracking jsonb;
