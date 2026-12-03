-- Quick-reply button choices from the WhatsApp order confirmation (shown to operators). Additive only.
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS whatsapp_reschedule_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS whatsapp_modify_at TIMESTAMPTZ NULL;
