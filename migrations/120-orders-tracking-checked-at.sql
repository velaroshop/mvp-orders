-- Migration 120: when the tracking sync last asked Helpship about an order (changed or not).
-- tracking_updated_at only moves when the status changes, so it cannot tell which orders the sync has not reached yet.
-- The cron checks the orders with the oldest (or no) check first, so a run cut short continues where it stopped.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_checked_at timestamptz;
