-- WhatsApp message for complete partial orders: "finish your order?" with Yes / Still thinking buttons.
-- Additive only: new nullable/defaulted columns, nothing existing is touched.

-- Master switch per organization (UI shown only to the superadmin org)
ALTER TABLE settings
  ADD COLUMN IF NOT EXISTS whatsapp_partial_enabled BOOLEAN NOT NULL DEFAULT false;

-- Per partial order: message delivery and the customer's answer
ALTER TABLE partial_orders
  ADD COLUMN IF NOT EXISTS whatsapp_message_sid TEXT NULL,
  ADD COLUMN IF NOT EXISTS whatsapp_sent_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS whatsapp_confirmed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS whatsapp_declined_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS whatsapp_reply TEXT NULL,
  ADD COLUMN IF NOT EXISTS whatsapp_reply_at TIMESTAMPTZ NULL;

-- Webhook looks up the partial order by the Twilio message SID
CREATE INDEX IF NOT EXISTS idx_partial_orders_whatsapp_message_sid
  ON partial_orders (whatsapp_message_sid)
  WHERE whatsapp_message_sid IS NOT NULL;
