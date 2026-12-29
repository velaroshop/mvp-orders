/**
 * Helpship WMS API Integration
 * 
 * Autentificare: OAuth2 Client Credentials
 * Token URL: https://helpship-auth-develop.azurewebsites.net/connect/token
 * API Base: https://helpship-api-develop.azurewebsites.net
 */

// Removed getOrderPrefix import - now using orderSeries from store
import { deriveTrackingStatus } from "./tracking-status";

interface HelpshipTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

interface HelpshipOrderPayload {
  externalId: string;
  name: string;
  totalPrice: number;
  discountPrice: number;
  shippingPrice: number;
  shippingVatPercentage: number;
  currency: string;
  mailingAddress: {
    addressLine1: string;
    addressLine2?: string;
    street: string;
    number: string;
    zip: string;
    city: string;
    province: string;
    countryId: string | null; // countryId este în mailingAddress! (null dacă nu e setat)
    firstName?: string | null; // firstName este în mailingAddress!
    lastName?: string | null; // lastName este în mailingAddress!
    name?: string | null; // name (nume complet) este în mailingAddress!
    phone?: string | null; // phone este în mailingAddress!
    email?: string | null; // email este în mailingAddress!
  };
  firstName?: string; // Poate fi și la nivel principal (pentru compatibilitate)
  lastName?: string; // Poate fi și la nivel principal (pentru compatibilitate)
  phone?: string; // Poate fi și la nivel principal (pentru compatibilitate)
  email?: string | null;
  isTaxPayer: boolean;
  vatRegistrationNumber?: string | null;
  tradeRegisterNumber?: string | null;
  lockerId?: string | null;
  paymentProcessing?: string;
  deliveryServiceId?: string;
  paymentStatus?: string; // Status-ul plății (rămâne "Pending")
  status?: string | number; // Status-ul comenzii: 7 = OnHold, 0 = Pending (poate fi string sau number)
  statusName?: string; // Numele status-ului: "OnHold", "Pending", etc.
  customerNote?: string | null;
  shopOwnerNote?: string | null;
  orderLines: Array<{
    accountId?: string;
    name: string;
    variantName?: string;
    quantity: number;
    price: number;
    vatPercentage?: number;
    vatName?: string;
    externalSku?: string;
    externalId?: string;
  }>;
  packagingType?: string;
}

// A Helpship call that hangs would keep the function alive until Vercel kills it (300s) while the request may still be
// processed by Helpship later, so every call has a time limit
const TOKEN_TIMEOUT_MS = 20000;
const REQUEST_TIMEOUT_MS = 30000;

const isTimeoutError = (err: unknown) =>
  err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");

// Orders per /api/Order/track call (verified with 40 ids)
const TRACK_IDS_PER_CALL = 40;

class HelpshipClient {
  private clientId: string;
  private clientSecret: string;
  private tokenUrl: string;
  private apiBaseUrl: string;
  private accessToken: string | null = null;
  private tokenExpiresAt: number = 0;

  constructor(credentials?: {
    clientId?: string;
    clientSecret?: string;
    tokenUrl?: string;
    apiBaseUrl?: string;
  }) {
    this.clientId = credentials?.clientId || process.env.HELPSHIP_CLIENT_ID || "";
    this.clientSecret = credentials?.clientSecret || process.env.HELPSHIP_CLIENT_SECRET || "";
    this.tokenUrl =
      credentials?.tokenUrl ||
      process.env.HELPSHIP_TOKEN_URL ||
      "https://helpship-auth-develop.azurewebsites.net/connect/token";
    this.apiBaseUrl =
      credentials?.apiBaseUrl ||
      process.env.HELPSHIP_API_BASE_URL ||
      "https://helpship-api-develop.azurewebsites.net";

    if (!this.clientId || !this.clientSecret) {
      console.warn(
        "Helpship credentials not configured. API calls will fail.",
      );
    }
  }

  /**
   * Obține un access token OAuth2 folosind client credentials flow
   */
  private async getAccessToken(): Promise<string> {
    // Verifică dacă token-ul existent este încă valid (cu 5 minute buffer)
    const now = Date.now();
    if (this.accessToken && this.tokenExpiresAt > now + 5 * 60 * 1000) {
      console.log("[Helpship] Using cached access token");
      return this.accessToken;
    }

    console.log("[Helpship] Requesting new access token...");
    let response: Response;
    try {
      response = await fetch(this.tokenUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: this.clientId,
          client_secret: this.clientSecret,
          scope: "helpship.api",
        }),
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
    } catch (err) {
      // The token request creates nothing, so a timeout is the same as the service being unavailable (retried automatically)
      if (isTimeoutError(err)) throw new Error("Service Unavailable: Helpship token request timed out");
      throw err;
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Helpship] Token request failed:", {
        status: response.status,
        statusText: response.statusText,
        body: errorText,
      });
      throw new Error(
        `Failed to get Helpship access token: ${response.status} ${errorText}`,
      );
    }

    const data: HelpshipTokenResponse = await response.json();
    this.accessToken = data.access_token;
    this.tokenExpiresAt = now + data.expires_in * 1000;

    console.log("[Helpship] Access token obtained successfully");
    return this.accessToken;
  }

  /**
   * Face o cerere autentificată către Helpship API
   */
  private async makeAuthenticatedRequest(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<Response> {
    const token = await this.getAccessToken();

    const url = `${this.apiBaseUrl}${endpoint}`;
    console.log("[Helpship] Making request to:", url);
    const headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options.headers,
    };

    const maxRetries = 3;
    let lastResponse: Response | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        lastResponse = await fetch(url, {
          ...options,
          headers,
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
      } catch (err) {
        if (!isTimeoutError(err)) throw err;
        // Never retried: Helpship may still process a request that timed out. A timed out POST may have created
        // something, so it is reported like a 504 (checked manually); a timed out read is like a 503 (retried automatically)
        if (options.method === "POST") throw new Error(`Helpship request timed out (504)`);
        throw new Error(`Service Unavailable: Helpship request timed out`);
      }

      // Only retry on transient server errors (502, 503, 504)
      if (lastResponse.status === 502 || lastResponse.status === 503 || lastResponse.status === 504) {
        if (attempt < maxRetries) {
          const delayMs = attempt * 2000; // 2s, 4s
          console.warn(`[Helpship] Got ${lastResponse.status} on attempt ${attempt}/${maxRetries}, retrying in ${delayMs}ms...`);
          await new Promise(resolve => setTimeout(resolve, delayMs));
          continue;
        }
        console.error(`[Helpship] Got ${lastResponse.status} on final attempt ${attempt}/${maxRetries}, giving up.`);
      }

      return lastResponse;
    }

    return lastResponse!;
  }

  /**
   * Creează o comandă nouă în Helpship cu status ONHOLD
   * 
   * NOTĂ: Pentru status ONHOLD, probabil trebuie creată normal și apoi actualizată
   * sau există un câmp special. Vom verifica după testare.
   */
  async createOrder(
    orderData: {
      orderId: string; // ID-ul nostru intern (externalId)
      orderNumber: number; // Numărul comenzii (pentru ORDER NAME)
      orderSeries: string; // Order series din store (ex: "VLR", "JMR-TEST")
      orderEmail?: string | null; // Email din store settings pentru Helpship
      customerName: string;
      customerPhone: string;
      county: string;
      city: string;
      address: string;
      addressDetails?: string | null; // Detalii adresă (bloc, scara, apt)
      postalCode?: string | null; // Cod poștal deja confirmat pe comandă (la recrearea unei comenzi modificate)
      offerCode: string;
      productSku?: string | null; // SKU-ul produsului pentru Helpship (folosit dacă nu există variații)
      productName?: string | null; // Numele produsului din baza noastră
      productQuantity?: number; // Cantitatea produsului din oferta selectată
      subtotal: number;
      shippingCost: number;
      total: number;
      selectedVariations?: Array<{ // Variații selectate de client (înlocuiesc produsul principal în Helpship)
        productId: string;
        name: string;
        sku: string;
        quantity: number;
      }>;
      upsells?: Array<{
        upsellId: string;
        title: string;
        quantity: number;
        price: number;
        productSku?: string | null;
        productName?: string;
      }>;
      vatPercentage?: number; // 21 for VAT payers, 0 for non-VAT payers
    },
  ): Promise<{ orderId: string; rawResponse?: any }> {
    // Separăm numele în firstName și lastName
    const nameParts = orderData.customerName.trim().split(/\s+/);
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";
    
    console.log("[Helpship] Parsed customer name:", {
      fullName: orderData.customerName,
      firstName,
      lastName,
    });

    // Adresă = strada + număr (addressLine1/street)
    // Detalii adresă = bloc, scara, apt (addressLine2/number)
    // addressDetails is only populated when the operator fills it in the confirm modal
    const addressLine2 = orderData.addressDetails || "";

    // Obține GUID-ul pentru România (sau folosește null dacă nu se găsește)
    // When Helpship cannot answer, the error is thrown (the order is retried later) instead of creating it without a country
    const countryId = await this.getRomaniaCountryId();

    // Folosește order_series din store pentru numele comenzii
    const orderName = `${orderData.orderSeries}-${String(orderData.orderNumber).padStart(5, "0")}`;

    // Construim payload-ul conform documentației Helpship
    const payload: HelpshipOrderPayload = {
      externalId: orderData.orderId,
      name: orderName, // Format: JMR-TEST-00001, JMR-TEST-00002, etc.
      totalPrice: orderData.total,
      discountPrice: 0, // TODO: calculați dacă există discount
      shippingPrice: orderData.shippingCost,
      shippingVatPercentage: orderData.vatPercentage ?? 21,
      currency: "RON",
      mailingAddress: {
        addressLine1: orderData.address,
        addressLine2: addressLine2 || undefined,
        street: orderData.address,
        number: addressLine2 || "",
        zip: orderData.postalCode || "", // gol la prima trimitere; codul îl pune confirmarea
        city: orderData.city,
        province: orderData.county,
        countryId: countryId, // GUID pentru România (sau null dacă nu s-a găsit)
        firstName: firstName || null, // firstName în mailingAddress!
        lastName: lastName || null, // lastName în mailingAddress!
        name: orderData.customerName || null, // Nume complet în mailingAddress!
        phone: orderData.customerPhone || null, // phone în mailingAddress!
        email: orderData.orderEmail || null, // Email from store settings or default
      },
      firstName: firstName || undefined, // Poate fi și la nivel principal (pentru compatibilitate)
      lastName: lastName || undefined, // Poate fi și la nivel principal (pentru compatibilitate)
      phone: orderData.customerPhone || undefined, // Poate fi și la nivel principal (pentru compatibilitate)
      email: orderData.orderEmail || null, // Email from store settings or default
      isTaxPayer: false,
      vatRegistrationNumber: null,
      tradeRegisterNumber: null,
      lockerId: null,
      paymentProcessing: "Manual", // Metoda de plată: Manual (nu Checkout)
      paymentStatus: "Pending", // Status-ul plății (rămâne "Pending")
      status: 7, // Status-ul comenzii: 7 = OnHold (enum: 0=Pending, 1=Packing, 2=Packed, 3=Fulfilled, 4=Incomplete, 5=Error, 6=Archived, 7=OnHold)
      statusName: "OnHold", // Încercăm și cu statusName (string)
      customerNote: null,
      shopOwnerNote: null,
      orderLines: [
        // If product has variations: send each variation as a separate line item
        // If no variations: send the main product as a single line item
        ...(orderData.selectedVariations && orderData.selectedVariations.filter(v => v.quantity > 0).length > 0
          ? orderData.selectedVariations.filter(v => v.quantity > 0).map(variation => ({
              name: variation.name,
              quantity: variation.quantity,
              price: variation.quantity > 0 && orderData.productQuantity && orderData.productQuantity > 0
                ? orderData.subtotal / orderData.productQuantity // preț per bucată (același pentru toate variațiile)
                : orderData.subtotal,
              vatPercentage: orderData.vatPercentage ?? 21,
              externalSku: variation.sku,
            }))
          : [{
              name: orderData.productName || orderData.productSku || "Product",
              quantity: orderData.productQuantity || 1,
              price: (orderData.productQuantity || 1) > 0
                ? orderData.subtotal / (orderData.productQuantity || 1)
                : orderData.subtotal,
              vatPercentage: orderData.vatPercentage ?? 21,
              externalSku: orderData.productSku || undefined,
            }]
        ),
        // Add upsells as separate products
        ...(orderData.upsells || []).map(upsell => ({
          name: upsell.productName || upsell.title,
          quantity: upsell.quantity,
          price: upsell.price,
          vatPercentage: orderData.vatPercentage ?? 21,
          externalSku: upsell.productSku || undefined,
        })),
      ],
      packagingType: "Envelope", // Sau alt tip conform documentației
      // deliveryServiceId - opțional, probabil trebuie obținut din API
    };

    console.log("[Helpship] Creating order with payload:", JSON.stringify(payload, null, 2));

    const response = await this.makeAuthenticatedRequest("/api/Order", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    console.log("[Helpship] Response status:", response.status, response.statusText);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Helpship] Order creation failed:", {
        status: response.status,
        statusText: response.statusText,
        body: errorText,
      });
      throw new Error(
        `Failed to create Helpship order: ${response.status} ${errorText}`,
      );
    }

    const responseData = await response.json();
    console.log("[Helpship] Order creation response:", JSON.stringify(responseData, null, 2));

    // Helpship ar trebui să returneze un orderId
    // Ajustăm câmpul exact după ce testăm
    const orderId = responseData.id || responseData.orderId || responseData.order_id;
    if (!orderId) {
      console.warn("[Helpship] No orderId found in response, full response:", responseData);
    }

    // Setăm status-ul la "OnHold" după creare folosind endpoint-ul specific /hold
    // Helpship creează comenzile cu status "Pending" (0) și trebuie să le punem pe hold explicit
    if (orderId && orderId !== "unknown") {
      console.log(`[Helpship] Setting order ${orderId} to OnHold using /hold endpoint...`);
      try {
        await this.setOrderStatus(orderId, "OnHold");
        console.log(`[Helpship] Order ${orderId} successfully set to OnHold`);
      } catch (statusError) {
        console.error("[Helpship] Failed to set order status to OnHold after creation:", statusError);
        // Nu aruncăm eroarea, comanda a fost creată cu succes, doar status-ul nu s-a setat
      }
    }

    return {
      orderId: orderId || "unknown",
      rawResponse: responseData,
    };
  }


  /**
   * Obține GUID-ul pentru România din API (dacă există endpoint pentru țări)
   * TODO: Verifică în Swagger dacă există GET /api/Countries sau similar
   */
  async getRomaniaCountryId(): Promise<string | null> {
    // Folosim GET /api/Country pentru a obține lista de țări
    const endpoint = "/api/Country";

    try {
      console.log(`[Helpship] Getting countries from ${endpoint}...`);
      const response = await this.makeAuthenticatedRequest(endpoint, {
        method: "GET",
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`[Helpship] Countries response (first 100 chars):`, JSON.stringify(data).substring(0, 100));
        
        // Caută România în listă
        const countries = Array.isArray(data) ? data : data.items || data.data || [];
        const romania = countries.find(
          (c: any) =>
            c.name?.toLowerCase() === "romania" ||
            c.name?.toLowerCase() === "românia" ||
            c.alpha2Code === "RO" ||
            c.alpha2Code === "ROU" ||
            c.code === "RO" ||
            c.code === "ROU",
        );

        if (romania?.id) {
          console.log(`[Helpship] Found Romania countryId: ${romania.id}`);
          return romania.id;
        } else {
          console.warn(`[Helpship] Romania not found in countries list. Total countries: ${countries.length}`);
          // Log primul country pentru debugging
          if (countries.length > 0) {
            console.log(`[Helpship] First country example:`, JSON.stringify(countries[0], null, 2));
          }
        }
      } else {
        const errorText = await response.text();
        console.error(`[Helpship] Failed to get countries: ${response.status} ${errorText}`);
        // Nothing was created yet, so the order can safely be retried: reported like an unavailable service
        throw new Error(`Service Unavailable: Helpship countries request failed`);
      }
    } catch (err) {
      console.error(`[Helpship] Error getting countries:`, err instanceof Error ? err.message : String(err));
      throw err;
    }

    console.warn("[Helpship] Could not find Romania countryId from API");
    return null;
  }

  /**
   * Setează status-ul comenzii în Helpship
   * Folosește endpoint-uri specifice pentru diferite statusuri:
   * - POST /api/Order/{id}/hold pentru OnHold
   * - POST /api/Order/{id}/unhold pentru Pending
   * - PUT /api/Order/{id} pentru Archived
   */
  async setOrderStatus(
    helpshipOrderId: string,
    status: "OnHold" | "Pending" | "Archived",
  ): Promise<void> {
    if (status === "OnHold") {
      // Folosim endpoint-ul specific pentru a pune comanda pe hold
      const endpoint = `/api/Order/${helpshipOrderId}/hold`;
      console.log(`[Helpship] Setting order to OnHold using endpoint: ${endpoint}`);
      
      try {
        const response = await this.makeAuthenticatedRequest(endpoint, {
          method: "POST",
          // Endpoint-ul /hold nu necesită body, doar POST la endpoint
        });

        if (response.ok) {
          console.log(`[Helpship] Success setting order to OnHold using ${endpoint}`);
          return;
        } else {
          const errorText = await response.text();
          throw new Error(
            `Failed to set order to OnHold: ${response.status} ${errorText}`,
          );
        }
      } catch (err) {
        console.error(`[Helpship] Failed to set order to OnHold:`, err);
        throw err;
      }
    } else if (status === "Pending") {
      // Folosim endpoint-ul specific pentru a scoate comanda de pe hold (unhold)
      const endpoint = `/api/Order/${helpshipOrderId}/unhold`;
      console.log(`[Helpship] Setting order to Pending using endpoint: ${endpoint}`);
      
      try {
        const response = await this.makeAuthenticatedRequest(endpoint, {
          method: "POST",
          // Endpoint-ul /unhold nu necesită body, doar POST la endpoint
        });

        if (response.ok) {
          console.log(`[Helpship] Success setting order to Pending using ${endpoint}`);
          return;
        } else {
          const errorText = await response.text();
          throw new Error(
            `Failed to set order to Pending: ${response.status} ${errorText}`,
          );
        }
      } catch (err) {
        console.error(`[Helpship] Failed to set order to Pending:`, err);
        throw err;
      }
    } else if (status === "Archived") {
      // Pentru Archived, folosim endpoint-ul general de update sau un endpoint specific
      // Încercăm mai întâi cu endpoint-ul general PUT /api/Order/{id}
      const endpoint = `/api/Order/${helpshipOrderId}`;
      console.log(`[Helpship] Setting order to Archived using endpoint: ${endpoint}`);
      
      try {
        // Obținem comanda curentă pentru a păstra datele
        const currentOrderResponse = await this.makeAuthenticatedRequest(endpoint, {
          method: "GET",
        });

        if (!currentOrderResponse.ok) {
          const errorText = await currentOrderResponse.text();
          throw new Error(`Failed to get order: ${currentOrderResponse.status} ${errorText}`);
        }

        const currentOrder = await currentOrderResponse.json();
        
        // Actualizăm doar status-ul
        const updatePayload = {
          ...currentOrder,
          status: 6, // 6 = Archived (conform enum-ului din documentație)
          statusName: "Archived",
        };

        const response = await this.makeAuthenticatedRequest(endpoint, {
          method: "PUT",
          body: JSON.stringify(updatePayload),
        });

        if (response.ok) {
          console.log(`[Helpship] Success setting order to Archived using ${endpoint}`);
          return;
        } else {
          const errorText = await response.text();
          throw new Error(
            `Failed to set order to Archived: ${response.status} ${errorText}`,
          );
        }
      } catch (err) {
        console.error(`[Helpship] Failed to set order to Archived:`, err);
        throw err;
      }
    } else {
      throw new Error(`Unsupported status: ${status}`);
    }
  }

  /**
   * Post codes Helpship suggests for an address (by the id of the address of an order). Read only: the address is not changed.
   * Helpship matches on the street without the house number, so on cities it can differ from the number-level codes of our own data.
   */
  async searchPostCode(addressId: string): Promise<{
    suggestions: { code: string; locality: string; province: string; street: string | null }[];
    isConfident: boolean;
  }> {
    const response = await this.makeAuthenticatedRequest(`/api/AddressPostCode/${addressId}/searchPostCode`, {
      method: "POST",
      body: "{}",
    });
    if (!response.ok) throw new Error(`Helpship searchPostCode failed: ${response.status}`);
    const data = await response.json();
    const results: any[] = data?.value?.results ?? [];
    return {
      suggestions: results
        .filter((r) => r?.code)
        .map((r) => ({
          code: String(r.code),
          locality: r.locality ?? "",
          province: r.province ?? "",
          street: r.streetName ? `${r.streetType ?? ""} ${r.streetName}`.trim() : null,
        })),
      isConfident: data?.value?.isConfident === true,
    };
  }

  /**
   * Obține status-ul unei comenzi din Helpship
   */
  async getOrderStatus(helpshipOrderId: string): Promise<{ status: number; statusName: string } | null> {
    try {
      console.log(`[Helpship] Getting order status for ${helpshipOrderId}...`);
      const response = await this.makeAuthenticatedRequest(`/api/Order/${helpshipOrderId}`, {
        method: "GET",
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[Helpship] Failed to get order status: ${response.status} ${errorText}`);
        return null;
      }

      const order = await response.json();
      const status = order.status ?? null;
      const statusName = order.statusName ?? null;

      console.log(`[Helpship] Order ${helpshipOrderId} has status: ${status} (${statusName})`);
      return { status, statusName };
    } catch (err) {
      console.error(`[Helpship] Error getting order status:`, err);
      return null;
    }
  }

  /**
   * Anulează o comandă în Helpship folosind endpoint-ul specific
   * POST /api/order/cancel cu array de order IDs în body
   */
  async cancelOrder(helpshipOrderId: string): Promise<void> {
    const endpoint = `/api/order/cancel`;
    console.log(`[Helpship] Canceling order ${helpshipOrderId} using endpoint: ${endpoint}`);
    
    try {
      const response = await this.makeAuthenticatedRequest(endpoint, {
        method: "POST",
        body: JSON.stringify([helpshipOrderId]), // Array cu order ID
      });

      if (response.ok) {
        console.log(`[Helpship] Success canceling order ${helpshipOrderId}`);
        return;
      } else {
        const errorText = await response.text();
        throw new Error(
          `Failed to cancel order: ${response.status} ${errorText}`,
        );
      }
    } catch (err) {
      console.error(`[Helpship] Failed to cancel order:`, err);
      throw err;
    }
  }

  /**
   * Anulează anularea unei comenzi în Helpship folosind endpoint-ul specific
   * POST /api/Order/uncancel cu array de order IDs în body
   */
  async uncancelOrder(helpshipOrderId: string): Promise<void> {
    const endpoint = `/api/Order/uncancel`;
    console.log(`[Helpship] Uncanceling order ${helpshipOrderId} using endpoint: ${endpoint}`);
    
    try {
      const response = await this.makeAuthenticatedRequest(endpoint, {
        method: "POST",
        body: JSON.stringify([helpshipOrderId]), // Array cu order ID
      });

      if (response.ok) {
        console.log(`[Helpship] Success uncanceling order ${helpshipOrderId}`);
        return;
      } else {
        const errorText = await response.text();
        throw new Error(
          `Failed to uncancel order: ${response.status} ${errorText}`,
        );
      }
    } catch (err) {
      console.error(`[Helpship] Failed to uncancel order:`, err);
      throw err;
    }
  }

  /**
   * Obține datele complete ale unei comenzi din Helpship
   */
  async getOrder(helpshipOrderId: string): Promise<any | null> {
    try {
      console.log(`[Helpship] Getting order data for ${helpshipOrderId}...`);
      const response = await this.makeAuthenticatedRequest(`/api/Order/${helpshipOrderId}`, {
        method: "GET",
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[Helpship] Failed to get order: ${response.status} ${errorText}`);
        return null;
      }

      const order = await response.json();
      console.log(`[Helpship] Order ${helpshipOrderId} retrieved successfully`);
      return order;
    } catch (err) {
      console.error(`[Helpship] Error getting order:`, err);
      return null;
    }
  }

  /**
   * Obține numărul de unități în stoc pentru un produs după SKU
   * Încearcă mai multe strategii: ExternalSku, Code, și CodesSearch
   * Folosește endpoint-ul GET /api/Item pentru a obține datele complete incluzând stocul
   */
  async getProductStock(sku: string): Promise<number | null> {
    try {
      console.log(`[Helpship] Getting stock for product with SKU: ${sku}...`);

      // Strategy 1: Încearcă cu ExternalSku
      console.log(`[Helpship] Strategy 1: Trying /api/Item with ExternalSku parameter...`);
      let params = new URLSearchParams({ ExternalSku: sku });
      let endpoint = `/api/Item?${params.toString()}`;
      let response = await this.makeAuthenticatedRequest(endpoint, { method: "GET" });

      if (response.ok) {
        const data = await response.json();
        console.log(`[Helpship] ExternalSku response:`, data);

        // API poate returna un obiect direct sau un array
        if (data && typeof data === 'object') {
          // Dacă e array, luăm primul element
          const item = Array.isArray(data) ? data[0] : data;

          if (item) {
            // Câmpul corect este availableQuantity
            const stock = item.availableQuantity ?? item.quantityAvailable ?? item.available ?? item.quantity ?? 0;
            console.log(`[Helpship] ✓ Found item using ExternalSku, stock: ${stock}`, item);
            return stock;
          }
        }
        console.log(`[Helpship] ExternalSku found no items`);
      } else {
        const errorText = await response.text();
        console.log(`[Helpship] ExternalSku failed with status ${response.status}:`, errorText);
      }

      // Strategy 2: Încearcă cu Code
      console.log(`[Helpship] Strategy 2: Trying /api/Item with Code parameter...`);
      params = new URLSearchParams({ Code: sku });
      endpoint = `/api/Item?${params.toString()}`;
      response = await this.makeAuthenticatedRequest(endpoint, { method: "GET" });

      if (response.ok) {
        const data = await response.json();
        console.log(`[Helpship] Code response:`, data);

        if (data && typeof data === 'object') {
          const item = Array.isArray(data) ? data[0] : data;

          if (item) {
            const stock = item.availableQuantity ?? item.quantityAvailable ?? item.available ?? item.quantity ?? 0;
            console.log(`[Helpship] ✓ Found item using Code, stock: ${stock}`, item);
            return stock;
          }
        }
        console.log(`[Helpship] Code found no items`);
      } else {
        const errorText = await response.text();
        console.log(`[Helpship] Code failed with status ${response.status}:`, errorText);
      }

      // Strategy 3: Încearcă cu CodesSearch
      console.log(`[Helpship] Strategy 3: Trying /api/Item with CodesSearch parameter...`);
      params = new URLSearchParams({ CodesSearch: sku });
      endpoint = `/api/Item?${params.toString()}`;
      response = await this.makeAuthenticatedRequest(endpoint, { method: "GET" });

      if (response.ok) {
        const data = await response.json();
        console.log(`[Helpship] CodesSearch response:`, data);

        if (data && typeof data === 'object') {
          const item = Array.isArray(data) ? data[0] : data;

          if (item) {
            const stock = item.availableQuantity ?? item.quantityAvailable ?? item.available ?? item.quantity ?? 0;
            console.log(`[Helpship] ✓ Found item using CodesSearch, stock: ${stock}`, item);
            return stock;
          }
        }
        console.log(`[Helpship] CodesSearch found no items`);
      } else {
        const errorText = await response.text();
        console.log(`[Helpship] CodesSearch failed with status ${response.status}:`, errorText);
      }

      // Dacă nicio strategie nu a funcționat, returnăm null
      console.log(`[Helpship] ⚠️ Could not find stock for SKU ${sku} using any strategy`);
      return null;
    } catch (err) {
      console.error(`[Helpship] Error getting product stock:`, err);
      return null;
    }
  }

  /**
   * Actualizează o comandă existentă în Helpship
   * Poate actualiza datele comenzii și/sau status-ul
   */
  async updateOrder(
    helpshipOrderId: string,
    updates: {
      status?: "PENDING" | "ONHOLD";
      paymentStatus?: "Pending" | "Paid";
      customerName?: string;
      customerPhone?: string;
      postalCode?: string;
      shippingAddress?: {
        county?: string;
        city?: string;
        address?: string;
        addressLine2?: string;
        zip?: string;
      };
      // Alte câmpuri care pot fi actualizate
    },
  ): Promise<void> {
    console.log(`[Helpship] Updating order ${helpshipOrderId} with:`, JSON.stringify(updates, null, 2));

    // Dacă trebuie să setăm doar status-ul (fără alte update-uri), folosim direct /hold sau /unhold
    if (updates.status && Object.keys(updates).length === 1) {
      try {
        const helpshipStatus = updates.status === "PENDING" ? "Pending" : "OnHold";
        console.log(`[Helpship] Only status update requested, calling setOrderStatus directly...`);
        await this.setOrderStatus(helpshipOrderId, helpshipStatus);
        return;
      } catch (statusError) {
        console.warn("[Helpship] Failed to set order status, trying full update:", statusError);
        // Continuă cu update-ul complet
      }
    }

    // Dacă trebuie să setăm status-ul, o facem separat folosind /hold sau /unhold
    // Status-ul se setează DUPĂ update-ul datelor
    let shouldSetStatus: "OnHold" | "Pending" | null = null;
    if (updates.status) {
      shouldSetStatus = updates.status === "PENDING" ? "Pending" : "OnHold";
      console.log(`[Helpship] Will set status to ${shouldSetStatus} after data update`);
    } else {
      console.log(`[Helpship] No status update requested in updates object`);
    }

    // IMPORTANT: Nu putem folosi endpoint-ul general /api/Order/{id} pentru update
    // deoarece necesită permisiuni de administrator pentru modificarea status-ului
    // Folosim doar endpoint-uri specifice:
    // - /api/order/{id}/updateAddress pentru adresă
    // - /api/Order/{id}/unhold sau /hold pentru status
    
    // Dacă trebuie să actualizăm adresa, folosim endpoint-ul specific /updateAddress
    if (updates.customerName || updates.customerPhone || updates.shippingAddress || updates.postalCode) {
      try {
        // Obținem comanda curentă pentru a păstra datele existente
        const currentOrderResponse = await this.makeAuthenticatedRequest(`/api/Order/${helpshipOrderId}`, {
          method: "GET",
        });
        
        if (currentOrderResponse.ok) {
          const currentOrder = await currentOrderResponse.json();
          const currentAddress = currentOrder.mailingAddress || {};
          
          // Construim mailingAddress cu datele actualizate
          const nameParts = updates.customerName?.trim().split(/\s+/) || 
                           currentAddress.name?.trim().split(/\s+/) || [];
          const firstName = nameParts[0] || null;
          const lastName = nameParts.slice(1).join(" ") || null;
          
          // Street = full address (strada + nr), addressLine2 = detalii adresă (bloc, scara, apt)
          const street = updates.shippingAddress?.address || currentAddress.addressLine1 || "";
          const addressDetails = updates.shippingAddress?.addressLine2 ?? currentAddress.addressLine2 ?? null;

          // Construim payload-ul pentru updateAddress
          const addressPayload: any = {
            firstName: firstName || currentAddress.firstName || null,
            lastName: lastName || currentAddress.lastName || null,
            addressLine1: street,
            addressLine2: addressDetails,
            street: street,
            number: addressDetails || "",
            zip: updates.postalCode || updates.shippingAddress?.zip || currentAddress.zip || null,
            city: updates.shippingAddress?.city || currentAddress.city || "",
            province: updates.shippingAddress?.county || currentAddress.province || "",
            countryId: currentAddress.countryId || null,
            phone: updates.customerPhone || currentAddress.phone || null,
            email: currentAddress.email || null,
            isTaxpayer: currentAddress.isTaxPayer || false,
            vatRegistrationNumber: currentAddress.vatRegistrationNumber || null,
            tradeRegisterNumber: currentAddress.tradeRegisterNumber || null,
            lockerId: currentAddress.lockerId || null,
          };
          
          // Folosim endpoint-ul specific pentru actualizarea adresei
          // Încercăm ambele variante (Order și order) pentru compatibilitate
          const updateAddressEndpoints = [
            `/api/order/${helpshipOrderId}/updateAddress`,
            `/api/Order/${helpshipOrderId}/updateAddress`,
          ];
          
          let addressUpdated = false;
          for (const updateAddressEndpoint of updateAddressEndpoints) {
            try {
              console.log(`[Helpship] Updating address using endpoint: ${updateAddressEndpoint}`);
          
              const addressResponse = await this.makeAuthenticatedRequest(updateAddressEndpoint, {
                method: "POST",
                body: JSON.stringify(addressPayload),
              });
              
              if (addressResponse.ok) {
                console.log(`[Helpship] Address updated successfully using ${updateAddressEndpoint}`);
                addressUpdated = true;
                break; // Ieșim din loop dacă a reușit
              } else {
                const errorText = await addressResponse.text();
                console.log(`[Helpship] Endpoint ${updateAddressEndpoint} returned ${addressResponse.status}:`, errorText.substring(0, 200));
              }
            } catch (err) {
              console.log(`[Helpship] Endpoint ${updateAddressEndpoint} failed:`, err instanceof Error ? err.message : String(err));
              continue;
            }
          }
          
          if (!addressUpdated) {
            console.error(`[Helpship] Failed to update address. Tried: ${updateAddressEndpoints.join(", ")}`);
            // Nu aruncăm eroarea, continuăm cu setarea status-ului dacă e necesar
            console.warn("[Helpship] Continuing with status update despite address update failure");
          } else {
            console.log(`[Helpship] ✓ Address updated successfully`);
          }
        } else {
          console.warn(`[Helpship] Failed to fetch current order for address update`);
        }
      } catch (err) {
        console.error("[Helpship] Failed to update address:", err);
        // Nu aruncăm eroarea, continuăm cu setarea status-ului dacă e necesar
        console.warn("[Helpship] Continuing with status update despite address update failure");
      }
    } else {
      console.log("[Helpship] No address update needed");
    }

    // NOTĂ: Nu folosim endpoint-ul general /api/Order/{id} pentru update
    // deoarece necesită permisiuni de administrator și returnează eroare 500/405
    // Folosim doar endpoint-uri specifice:
    // - /api/order/{id}/updateAddress pentru adresă (deja făcut mai sus)
    // - /api/Order/{id}/unhold sau /hold pentru status (se face mai jos)

    // Dacă avem paymentStatus de actualizat, nu putem face update direct
    // (ar necesita permisiuni de administrator)
    if (updates.paymentStatus) {
      console.log(`[Helpship] Note: paymentStatus update requested (${updates.paymentStatus}), but cannot update via general endpoint (requires admin permissions)`);
    }

    // După update-ul datelor, setăm status-ul dacă e necesar
    // IMPORTANT: Status-ul se setează ÎNTOTDEAUNA după update-ul datelor
    console.log(`[Helpship] ========================================`);
    console.log(`[Helpship] Checking if status update is needed. shouldSetStatus: ${shouldSetStatus}`);
    console.log(`[Helpship] updates.status: ${updates.status}`);
    console.log(`[Helpship] ========================================`);
    
    if (shouldSetStatus) {
      console.log(`[Helpship] ✓ Status update needed: ${shouldSetStatus}`);
      console.log(`[Helpship] Calling setOrderStatus(${helpshipOrderId}, "${shouldSetStatus}")...`);
      try {
        await this.setOrderStatus(helpshipOrderId, shouldSetStatus);
        console.log(`[Helpship] ✓✓✓ Order status successfully set to ${shouldSetStatus}`);
      } catch (statusError) {
        console.error("[Helpship] ✗✗✗ Failed to set order status after update:", statusError);
        // Aruncăm eroarea pentru a vedea problema
        throw new Error(`Failed to set order status to ${shouldSetStatus}: ${statusError instanceof Error ? statusError.message : String(statusError)}`);
      }
    } else {
      console.log("[Helpship] ⚠️⚠️⚠️ No status update requested - shouldSetStatus is null/undefined");
      console.log("[Helpship] This should not happen if status: 'PENDING' was passed in updates");
    }
  }

  /**
   * Obține tracking status pentru o comandă din Helpship
   * Tracking status este separat de order status și indică stadiul livrării
   * Posibile valori: Unknown, InTransit, Delivered, Returned, Cancelled, etc.
   */
  async getTrackingStatus(helpshipOrderId: string): Promise<{
    trackingStatus: string | null;
    trackingNumber: string | null;
    deliveryService: string | null;
  } | null> {
    try {
      console.log(`[Helpship] Getting tracking status for order ${helpshipOrderId}...`);
      const response = await this.makeAuthenticatedRequest(`/api/Order/${helpshipOrderId}`, {
        method: "GET",
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[Helpship] Failed to get tracking status: ${response.status} ${errorText}`);
        return null;
      }

      const order = await response.json();

      // trackingStatusName contains the human-readable status: "InTransit", "Delivered", etc.
      // trackingStatus contains the numeric enum value (0=Unknown, 1=InTransit, 2=Delivered, etc.)
      const trackingStatus = order.trackingStatusName ?? null;
      const trackingNumber = order.trackingNumber ?? null;
      const deliveryService = order.deliveryServiceName ?? null;

      console.log(`[Helpship] Order ${helpshipOrderId} tracking: status=${trackingStatus}, tracking#=${trackingNumber}, service=${deliveryService}`);

      return {
        trackingStatus,
        trackingNumber,
        deliveryService,
      };
    } catch (err) {
      console.error(`[Helpship] Error getting tracking status:`, err);
      return null;
    }
  }

  /**
   * Istoricul evenimentelor de tracking al unei comenzi (GET /api/Order/track?ids=).
   * Doar pentru afișare, nu se salvează. Returnează null la eroare, ca modalul să rămână utilizabil.
   */
  async getTrackingEvents(helpshipOrderId: string): Promise<{
    recordedOn: string;
    location: string | null;
    description: string | null;
  }[] | null> {
    try {
      const response = await this.makeAuthenticatedRequest(
        `/api/Order/track?ids=${encodeURIComponent(helpshipOrderId)}`,
        { method: "GET" },
      );
      if (!response.ok) {
        console.error(`[Helpship] Failed to get tracking events: ${response.status}`);
        return null;
      }
      const result = await response.json();
      const events = Array.isArray(result) ? result[0]?.trackingEvents : null;
      if (!Array.isArray(events)) return [];
      return events
        .filter((e: { recordedOn?: string }) => !!e.recordedOn)
        .map((e: { recordedOn: string; location?: string | null; description?: string | null; message?: string | null }) => ({
          recordedOn: e.recordedOn,
          location: e.location ?? null,
          description: e.description ?? e.message ?? null,
        }))
        .sort((a: { recordedOn: string }, b: { recordedOn: string }) => b.recordedOn.localeCompare(a.recordedOn));
    } catch (err) {
      console.error(`[Helpship] Error getting tracking events:`, err);
      return null;
    }
  }

  /**
   * Obține tracking status pentru mai multe comenzi (batch)
   * Mai eficient pentru cron job decât apeluri individuale: un apel /api/Order/track pentru mai multe comenzi
   */
  async getTrackingStatusBatch(helpshipOrderIds: string[], batchSize = 10): Promise<Map<string, {
    trackingStatus: string | null;
    trackingNumber: string | null;
    deliveryService: string | null;
  }>> {
    const results = new Map<string, {
      trackingStatus: string | null;
      trackingNumber: string | null;
      deliveryService: string | null;
    }>();

    // GET /api/Order/track?ids=a&ids=b... answers for many orders at once (TRACK_IDS_PER_CALL per call).
    // `batchSize` is how many such calls run in parallel. A call that fails falls back to one request per order.
    const chunks: string[][] = [];
    for (let i = 0; i < helpshipOrderIds.length; i += TRACK_IDS_PER_CALL) {
      chunks.push(helpshipOrderIds.slice(i, i + TRACK_IDS_PER_CALL));
    }

    const fetchChunk = async (ids: string[]) => {
      try {
        const query = ids.map((id) => `ids=${encodeURIComponent(id)}`).join("&");
        const response = await this.makeAuthenticatedRequest(`/api/Order/track?${query}`, { method: "GET" });
        if (response.ok) {
          const rows = await response.json();
          if (Array.isArray(rows)) {
            for (const row of rows) {
              if (!row?.id) continue;
              results.set(row.id, {
                trackingStatus: deriveTrackingStatus(row.trackingStatusName ?? null, row.trackingEvents),
                trackingNumber: row.trackingNumber ?? null,
                deliveryService: row.carrierName ?? null,
              });
            }
            return;
          }
        } else {
          console.error(`[Helpship] Batch tracking call failed: ${response.status}`);
        }
      } catch (err) {
        console.error(`[Helpship] Batch tracking call error:`, err);
      }
      // Fallback: one request per order
      for (const orderId of ids) {
        const tracking = await this.getTrackingStatus(orderId);
        if (tracking) results.set(orderId, tracking);
      }
    };

    for (let i = 0; i < chunks.length; i += batchSize) {
      await Promise.all(chunks.slice(i, i + batchSize).map(fetchChunk));
    }

    return results;
  }

  /**
   * Get customer identity (order history stats) by Helpship order ID
   */
  async getCustomerIdentity(helpshipOrderId: string): Promise<{
    customerIdentityId: string;
    phone: string;
    totalOrders: number;
    firstOrderOn: string | null;
    lastOrderOn: string | null;
    ordersLast12Months: number;
    resolvedLast12Months: number;
    returnedLast12Months: number;
    returnRatePercent: number;
  } | null> {
    try {
      const response = await this.makeAuthenticatedRequest(
        `/api/CustomerIdentity/byOrder/${helpshipOrderId}`,
        { method: "GET" }
      );

      if (!response.ok) {
        console.error(`[Helpship] CustomerIdentity failed: ${response.status}`);
        return null;
      }

      return await response.json();
    } catch (err) {
      console.error(`[Helpship] Error getting customer identity:`, err);
      return null;
    }
  }
}

// Exportăm clasa pentru a putea crea instanțe cu credențiale custom
export { HelpshipClient };

// Exportăm o instanță singleton cu credențiale din env (pentru backward compatibility)
export const helpshipClient = new HelpshipClient();
