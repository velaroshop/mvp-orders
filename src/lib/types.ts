export type OrderStatus = "queue" | "pending" | "confirmed" | "cancelled" | "hold" | "sync_error" | "testing" | "scheduled";

export interface SelectedVariation {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
}

export type PartialOrderStatus = "pending" | "accepted" | "refused" | "unanswered" | "call_later" | "duplicate";

export type OfferCode = "offer_1" | "offer_2" | "offer_3";

export type UserRole = "owner" | "admin" | "store_manager";

export type MetaPurchaseStatus = "pending" | "sent" | "failed";

export type MetaEventName = "Purchase" | "InitiateCheckout" | "ViewContent" | "PageView";

export interface TrackingData {
  fbp?: string; // Facebook browser ID cookie (_fbp)
  fbc?: string; // Facebook click ID cookie (_fbc)
  utm_source?: string;
  utm_medium?: string;
  utm_term?: string;
  utm_content?: string;
  clientIpAddress?: string;
  clientUserAgent?: string;
  [key: string]: any; // Allow additional tracking params
}

export interface Customer {
  id: string;
  organizationId: string;
  phone: string;
  name?: string; // Name from most recent order
  firstOrderDate?: string;
  lastOrderDate?: string;
  totalOrders: number;
  totalSpent: number;
  createdAt: string;
  updatedAt: string;
  isBlacklisted?: boolean;
  blacklistedAt?: string;
  blacklistedReason?: string;
  isLoyal?: boolean;
  loyalSince?: string | null;
  loyalOverride?: boolean | null; // true = marked by hand, false = removed by hand, null = automatic rule
  deliveredCount?: number;
  returnedCount?: number;
}

export interface LandingPage {
  id: string;
  name: string;
  publicKey: string;
  active: boolean;
}

export interface Order {
  id: string;
  customerId: string; // Reference to customer
  landingKey: string;
  offerCode: OfferCode;
  phone: string; // Kept in order for historical record
  fullName: string; // Kept in order for historical record
  county: string;
  city: string;
  address: string;
  streetNumber?: string; // Numărul strazii extras separat (deprecated - use addressDetails)
  addressDetails?: string; // Detalii adresă: bloc, scară, apt, indicații
  postalCode?: string; // Cod poștal sugerat de Helpship
  productName?: string; // Numele produsului
  productSku?: string; // SKU-ul produsului
  productQuantity?: number; // Cantitatea produsului
  upsells: string[];
  subtotal: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  helpshipOrderId?: string;
  orderNumber?: number;
  orderSeries?: string; // Order series from store (e.g., "JMR-TEST-", "VELARO-")
  orderNote?: string; // Notă pentru comanda (max 2 linii)
  holdFromStatus?: OrderStatus; // Status-ul înainte de hold (pentru UNHOLD)
  fromPartialId?: string; // ID-ul partial order-ului din care provine
  source?: string; // Sursa comenzii: "direct" sau "partial"
  queueExpiresAt?: string; // Timestamp when queue expires (3 minutes from creation)
  promotedFromTesting?: boolean; // Flag to indicate order was promoted from testing status
  confirmerName?: string; // Name of the user who confirmed/created the order
  cancellerName?: string; // Name of the user who cancelled the order
  cancelledNote?: string; // Note explaining why order was cancelled
  scheduledDate?: string; // Scheduled date for order confirmation (YYYY-MM-DD)
  // Meta Tracking fields
  fbclid?: string; // Facebook click ID from URL
  fbc?: string; // Facebook click cookie
  gclid?: string; // Google click ID
  ttclid?: string; // TikTok click ID
  utmCampaign?: string; // UTM campaign parameter
  trackingData?: TrackingData; // Additional tracking data (JSONB)
  landingUrl?: string; // Original landing page URL
  eventSourceUrl?: string; // Widget iframe URL (event_source_url for CAPI)
  metaPurchaseStatus?: MetaPurchaseStatus; // CAPI delivery status
  metaPurchaseEventId?: string; // Event ID for deduplication
  metaPurchaseSentAt?: string; // Timestamp when Purchase event was sent
  metaPurchaseLastError?: string; // Last error message if failed
  // Tracking status from Helpship
  trackingStatus?: string; // InTransit, Delivered, Returned, Cancelled, etc.
  trackingUpdatedAt?: string; // Last sync timestamp
  // Sync error info
  syncErrorMessage?: string; // Error message when sync to Helpship fails
  // AI Phone Call fields
  callStatus?: string;
  callAttempts?: number;
  lastCallAt?: string;
  // Product variations selected by customer
  selectedVariations?: SelectedVariation[];
  whatsappConfirmedAt?: string;
  whatsappRescheduleAt?: string; // Customer tapped "Vreau livrare în altă zi"
  whatsappModifyAt?: string; // Customer tapped "Vreau să modific comanda"
  whatsappReply?: string; // Free-text replies from the customer, newline separated
  whatsappReplyAt?: string;
  // Loyal customer state (attached by the orders list API)
  customerIsLoyal?: boolean;
  customerDeliveredCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface PartialOrder {
  id: string;
  organizationId: string;
  partialNumber?: number; // Auto-incrementing number starting from 1
  landingKey: string;
  offerCode?: OfferCode;
  phone?: string;
  fullName?: string;
  county?: string;
  city?: string;
  address?: string;
  postalCode?: string;
  productName?: string;
  productSku?: string;
  productQuantity?: number;
  upsells: string[];
  subtotal?: number;
  shippingCost?: number;
  total?: number;
  lastCompletedField?: string;
  completionPercentage: number;
  status: PartialOrderStatus;
  convertedToOrderId?: string;
  convertedAt?: string;
  createdAt: string;
  updatedAt: string;
  abandonedAt?: string;
  storeUrl?: string | null; // URL of the store from which the partial order originated
  selectedVariations?: SelectedVariation[];
  /** Variations of the landing page's product (empty when the product has none): the agent picks one when the customer did not */
  variationOptions?: { productId: string; name: string; sku: string; inStock: boolean }[];
  /** Offers of the landing page and its shipping price, to correct the order while on the phone */
  offers?: { code: OfferCode; quantity: number; price: number }[];
  landingShippingCost?: number;
  /** WhatsApp "finish your order?" message: when it was sent and what the customer answered */
  whatsappSentAt?: string | null;
  whatsappConfirmedAt?: string | null;
  whatsappDeclinedAt?: string | null;
  whatsappReply?: string | null;
  whatsappDeclineReason?: "price" | "product" | "later" | null;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  role: UserRole;
  createdBy?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    email: string;
    name?: string;
  };
  creator?: {
    id: string;
    email: string;
    name?: string;
  };
}

export interface MetaEventsOutbox {
  id: string;
  orderId: string;
  eventName: MetaEventName;
  payload: Record<string, any>; // JSONB payload for CAPI
  attempts: number;
  status: MetaPurchaseStatus;
  lastAttemptAt?: string;
  nextRetryAt?: string;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

// Ads Dashboard types
export interface AdCampaignInsight {
  id: string;
  organizationId: string;
  adAccountId: string;
  campaignId: string;
  campaignName: string;
  campaignStatus: string;
  campaignObjective: string;
  date: string;
  spend: number;
  impressions: number;
  linkClicks: number;
  cpm: number;
  ctr: number;
  cpc: number;
  metaPurchases: number;
  metaPurchaseValue: number;
  fetchedAt: string;
}

export interface AdsKPIs {
  adSpend: number;
  revenue: number;
  roas: number | null;
  metaRevenue: number;
  metaRoas: number | null;
  cpa: number | null;
  cpm: number;
  ctr: number;
  cpc: number;
  impressions: number;
  linkClicks: number;
  orders: number;
}

export interface AdsCampaignRow {
  campaignId: string;
  campaignName: string;
  campaignStatus: string;
  campaignObjective: string;
  spend: number;
  impressions: number;
  linkClicks: number;
  cpm: number;
  ctr: number;
  cpc: number;
  metaPurchases: number;
  metaPurchaseValue: number;
  metaRoas: number | null;
}

