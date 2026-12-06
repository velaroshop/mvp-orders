-- Why a customer who pressed "Mă mai gândesc" on the partial-order WhatsApp message is hesitating.
-- Additive only: new nullable columns, nothing existing is touched.

-- 'price' | 'product' | 'later'
ALTER TABLE partial_orders
  ADD COLUMN IF NOT EXISTS whatsapp_decline_reason TEXT NULL;

-- Twilio Content SID of the three-button question (created once through the API, then reused)
ALTER TABLE settings
  ADD COLUMN IF NOT EXISTS whatsapp_reason_content_sid TEXT NULL;
