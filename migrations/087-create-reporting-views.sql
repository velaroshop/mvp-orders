-- Read-only reporting views for external analysis (Windsor.ai -> Claude), REDUXIO only.
-- No customer personal data (name, phone, address). Lives in its own schema, not exposed by the API.
-- Before running: replace REDUXIO_ORG_ID (2 places) with REDUXIO's organization id.

CREATE SCHEMA IF NOT EXISTS reporting;

CREATE OR REPLACE VIEW reporting.orders_report AS
SELECT
  o.id                                                     AS order_id,
  CASE WHEN o.order_number IS NULL THEN NULL
       ELSE rtrim(COALESCE(o.order_series, 'VLR'), '-') || '-' || lpad(o.order_number::text, 5, '0')
  END                                                      AS nr_comanda,
  o.created_at                                             AS data_comanda,
  o.product_name                                           AS produs,
  o.product_sku                                            AS sku,
  o.offer_code                                             AS oferta,
  o.product_quantity                                       AS cantitate,
  o.total                                                  AS valoare_totala,
  CASE WHEN jsonb_typeof(o.upsells::jsonb) = 'array'
       THEN jsonb_array_length(o.upsells::jsonb) > 0
       ELSE false END                                      AS are_upsell,
  CASE
    WHEN o.status = 'cancelled' OR o.tracking_status = 'Cancelled' THEN 'anulată'
    WHEN o.tracking_status = 'Delivered'                            THEN 'livrată'
    WHEN o.tracking_status IN ('Returned', 'Returning')             THEN 'refuzată'
    WHEN o.status IN ('confirmed', 'scheduled')                     THEN 'confirmată'
    ELSE 'nouă'
  END                                                      AS status,
  o.status                                                 AS status_comanda,
  o.tracking_status                                        AS status_livrare,
  COALESCE(o.tracking_updated_at, o.updated_at)            AS data_status,
  o.landing_key                                            AS landing_page,
  s.url                                                    AS domeniu,
  o.fbclid,
  o.utm_campaign,
  o.tracking_data ->> 'utm_source'                         AS utm_source,
  o.tracking_data ->> 'utm_medium'                         AS utm_medium,
  o.tracking_data ->> 'utm_content'                        AS utm_content
FROM orders o
LEFT JOIN landing_pages lp ON lp.slug = o.landing_key AND lp.organization_id = o.organization_id
LEFT JOIN stores s         ON s.id = lp.store_id
WHERE o.organization_id = 'REDUXIO_ORG_ID'
  AND o.status <> 'testing';

CREATE OR REPLACE VIEW reporting.products_report AS
SELECT
  lp.slug                      AS landing_page,
  lp.name                      AS landing_page_nume,
  lp.status                    AS landing_page_status,
  p.name                       AS produs,
  p.sku,
  p.import_price               AS cost_produs_bucata_fara_tva,
  s.url                        AS domeniu,
  lp.quantity_offer_1          AS oferta_1_bucati,
  lp.price_1                   AS oferta_1_pret,
  lp.free_shipping_offer_1     AS oferta_1_livrare_gratuita,
  lp.quantity_offer_2          AS oferta_2_bucati,
  lp.price_2                   AS oferta_2_pret,
  lp.free_shipping_offer_2     AS oferta_2_livrare_gratuita,
  lp.quantity_offer_3          AS oferta_3_bucati,
  lp.price_3                   AS oferta_3_pret,
  lp.free_shipping_offer_3     AS oferta_3_livrare_gratuita,
  lp.shipping_price            AS pret_livrare_client,
  st.courier_cost              AS cost_curier_fara_tva,
  st.packaging_cost            AS cost_ambalare_fara_tva,
  st.vat_enabled               AS platitor_tva
FROM landing_pages lp
LEFT JOIN products p  ON p.id = lp.product_id
LEFT JOIN stores s    ON s.id = lp.store_id
LEFT JOIN settings st ON st.organization_id = lp.organization_id
WHERE lp.organization_id = 'REDUXIO_ORG_ID';

-- Only the dedicated reader may see these views
REVOKE ALL ON SCHEMA reporting FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA reporting FROM PUBLIC, anon, authenticated;
