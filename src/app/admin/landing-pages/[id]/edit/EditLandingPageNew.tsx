"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import NumberInput from "@/components/ui/NumberInput";
import { useSession } from "next-auth/react";
import { ArrowLeft, CircleCheck, CircleX, Eye, EyeOff, Send, TriangleAlert } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiSwitch from "@/components/ui-new/Switch";
import LandingFormSummary from "../../LandingFormSummary";

interface Product {
  id: string;
  name: string;
  sku?: string;
  status?: string;
}

interface Store {
  id: string;
  url: string;
}

interface LandingPage {
  id: string;
  product_id: string;
  store_id: string;
  name: string;
  slug: string;
  status: "draft" | "published" | "archived";
  thank_you_path?: string;
  main_sku?: string;
  quantity_offer_1?: number;
  quantity_offer_2?: number;
  quantity_offer_3?: number;
  offer_heading_1?: string;
  offer_heading_2?: string;
  offer_heading_3?: string;
  numeral_1?: string;
  numeral_2?: string;
  numeral_3?: string;
  offer_description_1?: string | null;
  offer_description_2?: string | null;
  offer_description_3?: string | null;
  order_button_text: string;
  srp: number;
  price_1: number;
  price_2: number;
  price_3: number;
  shipping_price: number;
  post_purchase_status: boolean;
  fb_pixel_id?: string;
  fb_conversion_token?: string;
  client_side_tracking: boolean;
  server_side_tracking: boolean;
  default_offer?: string;
  variations_label?: string;
  sales_page_url?: string | null;
  discount_type?: "percent" | "amount";
  free_shipping_offer_1?: boolean;
  free_shipping_offer_2?: boolean;
  free_shipping_offer_3?: boolean;
}

export default function EditLandingPageNew() {
  const router = useRouter();
  const params = useParams();
  const landingPageId = params.id as string;
  // Offer descriptions belong to the own-pages system, which only superadmins have (show them to everyone if that system opens up)
  const { data: session } = useSession();
  const isSuperadmin = (session?.user as { activeRole?: string } | undefined)?.activeRole === "owner" && (session?.user as { isSuperadminOrg?: boolean } | undefined)?.isSuperadminOrg === true;

  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [isLoadingStores, setIsLoadingStores] = useState(true);
  const [isLoadingPage, setIsLoadingPage] = useState(true);
  
  const [formData, setFormData] = useState<LandingPage | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitTried, setSubmitTried] = useState(false);
  const REQUIRED_KEYS = ["thank_you_path", "offer_heading_1", "offer_heading_2", "offer_heading_3", "numeral_1", "numeral_2", "numeral_3", "order_button_text"];
  const isBlank = (k: string) => !String((formData as unknown as Record<string, unknown> | null)?.[k] ?? "").trim();
  const bad = (k: string) => (touched[k] || submitTried) && isBlank(k);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [storeSearch, setStoreSearch] = useState("");
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [showStoreDropdown, setShowStoreDropdown] = useState(false);
  const [selectedProductVariationsCount, setSelectedProductVariationsCount] = useState(0);
  const [postsaleUpsells, setPostsaleUpsells] = useState<{ id?: string }[]>([]);
  const [isLoadingUpsells, setIsLoadingUpsells] = useState(true);
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [slugUsedBy, setSlugUsedBy] = useState<string | null>(null);
  const [slugEdited, setSlugEdited] = useState(false);

  useEffect(() => {
    if (landingPageId) {
      fetchProducts();
      fetchStores();
      fetchLandingPage();
      fetchUpsells();
    }
  }, [landingPageId]);

  useEffect(() => {
    if (!slugEdited) return;
    const slug = formData?.slug?.trim();
    if (!slug) {
      setSlugStatus("idle");
      setSlugUsedBy(null);
      return;
    }
    setSlugStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ slug });
        if (landingPageId) params.set("excludeId", landingPageId);
        const res = await fetch(`/api/landing-pages/check-slug?${params}`);
        const data = await res.json();
        if (data.available) {
          setSlugStatus("available");
          setSlugUsedBy(null);
        } else {
          setSlugStatus("taken");
          setSlugUsedBy(data.usedBy || null);
        }
      } catch {
        setSlugStatus("idle");
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [formData?.slug, landingPageId, slugEdited]);

  async function fetchProducts() {
    try {
      setIsLoadingProducts(true);
      const response = await fetch("/api/products");
      if (response.ok) {
        const data = await response.json();
        setProducts(data.products || []);
      }
    } catch (err) {
      console.error("Error fetching products:", err);
    } finally {
      setIsLoadingProducts(false);
    }
  }

  async function fetchStores() {
    try {
      setIsLoadingStores(true);
      const response = await fetch("/api/stores");
      if (response.ok) {
        const data = await response.json();
        setStores(data.stores || []);
      }
    } catch (err) {
      console.error("Error fetching stores:", err);
    } finally {
      setIsLoadingStores(false);
    }
  }

  async function fetchLandingPage() {
    try {
      setIsLoadingPage(true);
      const response = await fetch("/api/landing-pages");
      
      if (!response.ok) {
        throw new Error("Failed to fetch landing pages");
      }

      const data = await response.json();
      const page = data.landingPages?.find((p: LandingPage) => p.id === landingPageId);
      
      if (!page) {
        throw new Error("Landing page not found");
      }

      setFormData(page);
      // Set search values for display
      const product = data.landingPages?.find((p: { id: string }) => p.id === landingPageId)?.products;
      const store = data.landingPages?.find((p: { id: string }) => p.id === landingPageId)?.stores;
      if (product) setProductSearch(product.name);
      if (store) setStoreSearch(store.url);
      // Load variations count for the product
      if (page.product_id) {
        try {
          const r = await fetch(`/api/products/${page.product_id}`);
          const d = await r.json();
          setSelectedProductVariationsCount((d.product?.variations || []).length);
        } catch { /* non-blocking */ }
      }
    } catch (err) {
      console.error("Error fetching landing page:", err);
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load landing page",
      });
    } finally {
      setIsLoadingPage(false);
    }
  }

  async function fetchUpsells() {
    try {
      setIsLoadingUpsells(true);
      const response = await fetch("/api/upsells");

      if (!response.ok) {
        console.error("Failed to fetch upsells");
        return;
      }

      const data = await response.json();
      const allUpsells = data.upsells || [];

      // Filter postsale upsells for this landing page
      const postsale = allUpsells.filter(
        (u: { landing_page_id: string; type: string }) => u.landing_page_id === landingPageId && u.type === "postsale"
      );

      setPostsaleUpsells(postsale);
    } catch (err) {
      console.error("Error fetching upsells:", err);
    } finally {
      setIsLoadingUpsells(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData) return;

    const firstBlank = REQUIRED_KEYS.find(isBlank);
    if (firstBlank) {
      setSubmitTried(true);
      document.getElementById(`field-${firstBlank}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById(`field-${firstBlank}`)?.focus({ preventScroll: true });
      return;
    }

    setIsSaving(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/landing-pages/${landingPageId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productId: formData.product_id,
          storeId: formData.store_id,
          name: formData.name,
          slug: formData.slug,
          thankYouPath: formData.thank_you_path || "thank-you",
          mainSku: products.find(p => p.id === formData.product_id)?.sku || "",
          quantityOffer1: formData.quantity_offer_1 || 1,
          quantityOffer2: formData.quantity_offer_2 || 2,
          quantityOffer3: formData.quantity_offer_3 || 3,
          offerHeading1: formData.offer_heading_1 || "Ieftin",
          offerHeading2: formData.offer_heading_2 || "Avantajos",
          offerHeading3: formData.offer_heading_3 || "Super ofertă",
          numeral1: formData.numeral_1 || "1 bucată",
          numeral2: formData.numeral_2 || "Două bucăți",
          numeral3: formData.numeral_3 || "Trei bucăți",
          // Only when the database has the columns (migration 106): otherwise the save would fail on an unknown column
          ...(isSuperadmin && "offer_description_1" in formData
            ? {
                offerDescription1: formData.offer_description_1 ?? "",
                offerDescription2: formData.offer_description_2 ?? "",
                offerDescription3: formData.offer_description_3 ?? "",
              }
            : {}),
          orderButtonText: formData.order_button_text,
          srp: formData.srp,
          price1: formData.price_1,
          price2: formData.price_2,
          price3: formData.price_3,
          shippingPrice: formData.shipping_price,
          free_shipping_offer_1: formData.free_shipping_offer_1 || false,
          free_shipping_offer_2: formData.free_shipping_offer_2 || false,
          free_shipping_offer_3: formData.free_shipping_offer_3 || false,
          defaultOffer: formData.default_offer || "offer_1",
          postPurchaseStatus: formData.post_purchase_status,
          fbPixelId: formData.fb_pixel_id || "",
          fbConversionToken: formData.fb_conversion_token || "",
          clientSideTracking: formData.client_side_tracking,
          serverSideTracking: formData.server_side_tracking,
          variationsLabel: formData.variations_label || "",
          salesPageUrl: formData.sales_page_url || "",
          discountType: formData.discount_type || "percent",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to update landing page");
      }

      setMessage({ type: "success", text: "Landing page updated successfully!" });
      
      setTimeout(() => {
        router.push("/admin/landing-pages");
      }, 1000);
    } catch (error) {
      console.error("Error updating landing page:", error);
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to update landing page",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleStatus() {
    if (!formData) return;

    const currentStatus = formData.status;
    const newStatus = currentStatus === "published" ? "draft" : "published";

    try {
      const response = await fetch(`/api/landing-pages/${landingPageId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        throw new Error("Failed to update status");
      }

      setFormData({ ...formData, status: newStatus });
      setMessage({
        type: "success",
        text: `Status changed to ${newStatus}`,
      });
    } catch (error) {
      console.error("Error updating status:", error);
      setMessage({
        type: "error",
        text: "Failed to update status",
      });
    }
  }

  if (isLoadingPage) {
    return (
      <div className="mx-auto max-w-[1160px]">
        <UiCard className="p-5 text-center"><p className="text-sm text-ui-t3">Se încarcă pagina...</p></UiCard>
      </div>
    );
  }

  if (!formData) {
    return (
      <div className="mx-auto max-w-[1160px] space-y-3">
        <UiBanner tone="error">Pagina nu a fost găsită</UiBanner>
        <Link href="/admin/landing-pages" className="inline-block text-sm font-medium text-ui-accent-fg hover:underline">← Înapoi la pagini</Link>
      </div>
    );
  }

  const filteredProducts = products.filter(p => {
    // Filter out inactive products
    if (p.status === "inactive") return false;

    // Filter by search
    return p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(productSearch.toLowerCase()));
  });

  const filteredStores = stores.filter(s =>
    s.url.toLowerCase().includes(storeSearch.toLowerCase())
  );


  const numberInputCls = "h-[42px] w-full rounded-[10px] border border-ui-line2 bg-ui-surface px-3 text-sm text-ui-t1 placeholder:text-ui-t3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent";
  const dropdown = "absolute z-10 mt-1 max-h-52 w-full overflow-auto rounded-xl border border-ui-line2 bg-ui-surface shadow-ui";
  const dropdownItem = "w-full border-b border-ui-line px-3 py-2 text-left text-sm text-ui-t1 last:border-b-0 hover:bg-ui-raised";
  const selectedProduct = products.find((p) => p.id === formData.product_id);
  const selectedStore = stores.find((s) => s.id === formData.store_id);
  const required = (key: string) => (bad(key) ? "Câmpul este obligatoriu" : undefined);
  type TextKey = "thank_you_path" | "offer_heading_1" | "offer_heading_2" | "offer_heading_3" | "numeral_1" | "numeral_2" | "numeral_3" | "order_button_text";
  const textField = (key: TextKey, label: string, placeholder: string, maxLength: number, extra?: { className?: string; hint?: string }) => (
    <UiField label={label} error={required(key)} hint={extra?.hint} className={extra?.className}>
      <UiInput
        type="text"
        id={`field-${key}`}
        value={formData[key] ?? ""}
        onBlur={() => setTouched((t) => ({ ...t, [key]: true }))}
        onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
        invalid={bad(key)}
        placeholder={placeholder}
        maxLength={maxLength}
      />
    </UiField>
  );
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const storeUrl = selectedStore?.url;
  const discountType = formData.discount_type || "percent";
  const pct = (() => {
    const srp = Number(formData.srp) || 0;
    const price1 = Number(formData.price_1) || 0;
    return srp > 0 && price1 > 0 ? { percent: Math.round(((srp - price1) / srp) * 100), amount: Math.round(srp - price1) } : null;
  })();
  const postSaleActive = formData.post_purchase_status && postsaleUpsells.length > 0;
  const navItems: [string, string][] = [["lp-base", "Informații de bază"], ["lp-offers", "Oferte"], ["lp-qty", "Cantități"], ["lp-price", "Prețuri și livrare"], ["lp-track", "Urmărire"]];

  return (
    <div className="mx-auto max-w-[1160px] space-y-4">
      <div>
        <Link href="/admin/landing-pages" className="inline-flex items-center gap-1.5 text-[13px] text-ui-t3 hover:text-ui-t1"><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Înapoi la pagini</Link>
        <h1 className="mt-1.5 flex flex-wrap items-center gap-3 text-[22px] font-bold text-ui-t1">
          Editează pagina de vânzare
          {formData.status === "published" ? <UiBadge tone="green" dot>Publicat</UiBadge> : <UiBadge tone="orange" dot>Draft</UiBadge>}
        </h1>
        <p className="mt-0.5 text-[13px] text-ui-t3"><span className="font-mono text-ui-t2">{formData.slug}</span>{storeUrl ? ` · ${storeUrl}` : ""}</p>
      </div>

      <nav className="flex flex-wrap gap-1.5" aria-label="Secțiuni">
        {navItems.map(([id, label]) => (
          <button key={id} type="button" onClick={() => goTo(id)} className="rounded-full bg-ui-raised px-3 py-1.5 text-[13px] font-medium text-ui-t2 hover:bg-ui-line hover:text-ui-t1">{label}</button>
        ))}
      </nav>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
          <div className="flex min-w-0 flex-col gap-4">
            <UiCard className="scroll-mt-20 space-y-4 p-5" id="lp-base">
              <h2 className="text-[15px] font-bold text-ui-t1">Informații de bază</h2>

              <div>
                <UiField label="Produs *" hint="Produsul asociat acestei pagini.">
                  <div className="relative">
                    <UiInput
                      type="text"
                      value={productSearch}
                      onChange={(e) => {
                        setProductSearch(e.target.value);
                        setShowProductDropdown(true);
                      }}
                      onFocus={() => {
                        setShowProductDropdown(true);
                      }}
                      onBlur={() => {
                        setTimeout(() => setShowProductDropdown(false), 200);
                      }}
                      placeholder="Caută produs..."
                      autoComplete="off"
                    />
                    {showProductDropdown && filteredProducts.length > 0 && (
                      <div className={dropdown}>
                        {filteredProducts.map((product) => (
                          <button
                            key={product.id}
                            type="button"
                            onClick={async () => {
                              setFormData({ ...formData, product_id: product.id });
                              setProductSearch(product.name);
                              setShowProductDropdown(false);
                              try {
                                const r = await fetch(`/api/products/${product.id}`);
                                const d = await r.json();
                                setSelectedProductVariationsCount((d.product?.variations || []).length);
                              } catch { setSelectedProductVariationsCount(0); }
                            }}
                            className={dropdownItem}
                          >
                            <div className="font-semibold">{product.name}</div>
                            {product.sku && <div className="text-xs text-ui-t3">SKU: {product.sku}</div>}
                          </button>
                        ))}
                      </div>
                    )}
                    {showProductDropdown && filteredProducts.length === 0 && productSearch && (
                      <div className="absolute z-10 mt-1 w-full rounded-xl border border-ui-line2 bg-ui-surface p-3 shadow-ui">
                        <p className="text-xs italic text-ui-t3">Niciun produs găsit</p>
                      </div>
                    )}
                  </div>
                </UiField>
                {formData.product_id && (
                  <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-ui-green-bg p-2.5 text-ui-green-fg">
                    <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <p className="text-sm"><b>{selectedProduct?.name || "Se încarcă..."}</b>{selectedProduct?.sku && <small className="ml-1.5 text-xs opacity-80">SKU: {selectedProduct.sku}</small>}</p>
                  </div>
                )}
              </div>

              {selectedProductVariationsCount > 0 && (
                <UiField label="Etichetă variații" hint={<>Text afișat clientului deasupra selectorului de variații. Gol = „Alege varianta”. <span className="tabular-nums">{(formData.variations_label || "").length}/60</span></>}>
                  <UiInput
                    type="text"
                    value={formData.variations_label || ""}
                    onChange={(e) => setFormData((f) => (f ? { ...f, variations_label: e.target.value } : f))}
                    placeholder="ex. Alege culorile dorite"
                    maxLength={60}
                  />
                </UiField>
              )}

              <div>
                <UiField label="Magazin *" hint="Magazinul căruia îi aparține această pagină.">
                  <div className="relative">
                    <UiInput
                      type="text"
                      value={storeSearch}
                      onChange={(e) => {
                        setStoreSearch(e.target.value);
                        setShowStoreDropdown(true);
                      }}
                      onFocus={() => {
                        setShowStoreDropdown(true);
                      }}
                      onBlur={() => {
                        setTimeout(() => setShowStoreDropdown(false), 200);
                      }}
                      placeholder="Caută magazin..."
                      autoComplete="off"
                    />
                    {showStoreDropdown && filteredStores.length > 0 && (
                      <div className={dropdown}>
                        {filteredStores.map((store) => (
                          <button
                            key={store.id}
                            type="button"
                            onClick={() => {
                              setFormData({ ...formData, store_id: store.id });
                              setStoreSearch(store.url);
                              setShowStoreDropdown(false);
                            }}
                            className={dropdownItem}
                          >
                            {store.url}
                          </button>
                        ))}
                      </div>
                    )}
                    {showStoreDropdown && filteredStores.length === 0 && storeSearch && (
                      <div className="absolute z-10 mt-1 w-full rounded-xl border border-ui-line2 bg-ui-surface p-3 shadow-ui">
                        <p className="text-xs italic text-ui-t3">Niciun magazin găsit</p>
                      </div>
                    )}
                  </div>
                </UiField>
                {formData.store_id && (
                  <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-ui-green-bg p-2.5 text-ui-green-fg">
                    <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <p className="text-sm font-semibold">{selectedStore?.url || "Se încarcă..."}</p>
                  </div>
                )}
              </div>

              <UiField label="Nume *" hint="Numele paginii (max. 30 caractere).">
                <UiInput type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Nume" maxLength={30} required />
              </UiField>

              <div>
                <UiField label="Slug *">
                  <UiInput
                    type="text"
                    value={formData.slug}
                    onChange={(e) => { setSlugEdited(true); setFormData({ ...formData, slug: e.target.value.toLowerCase().replace(/\s+/g, "-") }); }}
                    invalid={slugStatus === "taken"}
                    className={slugStatus === "available" ? "!border-ui-green-fg" : ""}
                    placeholder="Slug"
                    maxLength={30}
                    required
                  />
                </UiField>
                {slugStatus === "checking" && (
                  <p className="mt-1.5 flex items-center gap-2 text-[12.5px] text-ui-t3">
                    <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-ui-line2 border-t-ui-accent" />
                    Se verifică disponibilitatea...
                  </p>
                )}
                {slugStatus === "available" && <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-ui-green-fg"><CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />Disponibil</p>}
                {slugStatus === "taken" && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-ui-red-fg"><CircleX className="h-3.5 w-3.5" aria-hidden="true" />Deja folosit{slugUsedBy ? ` de: ${slugUsedBy}` : ""}</p>
                )}
                {slugStatus === "idle" && (
                  <p className="mt-1.5 text-xs text-ui-t3">Ultima parte din URL-ul paginii. De ex. „produs” → {storeUrl || "www.magazin.ro"}/produs</p>
                )}
              </div>

              <UiField label="URL pagină de vânzare" hint="Opțional. Dacă îl completezi, în lista de pagini apare butonul „Vezi LP”.">
                <UiInput type="text" value={formData.sales_page_url || ""} onChange={(e) => setFormData({ ...formData, sales_page_url: e.target.value })} placeholder="https://magazin.ro/products/produs" maxLength={500} />
              </UiField>

              {textField("thank_you_path", "Thank You Path *", "thank-you", 30, {
                hint: `„thank-you” înseamnă că pagina de mulțumire e ${storeUrl || "magazinul-tau.ro"}/${formData.thank_you_path || "…"}.`,
              })}
            </UiCard>

            <UiCard className="scroll-mt-20 space-y-4 p-5" id="lp-offers">
              <h2 className="text-[15px] font-bold text-ui-t1">Setări oferte</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                {textField("offer_heading_1", "Titlu ofertă 1 *", "Ieftin", 16)}
                {textField("offer_heading_2", "Titlu ofertă 2 *", "Avantajos", 16)}
                {textField("offer_heading_3", "Titlu ofertă 3 *", "Super ofertă", 16)}
              </div>
              <p className="-mt-2 text-xs text-ui-t3">Max. 16 caractere fiecare</p>
              <div className="grid gap-4 sm:grid-cols-3">
                {textField("numeral_1", "Numeral 1 *", "1 bucată", 20)}
                {textField("numeral_2", "Numeral 2 *", "Două bucăți", 20)}
                {textField("numeral_3", "Numeral 3 *", "Trei bucăți", 20)}
              </div>
              <p className="-mt-2 text-xs text-ui-t3">Max. 20 caractere fiecare</p>

              {/* Optional descriptions under the offers (V4 form of the own pages); shown once migration 106 has been run */}
              {isSuperadmin && "offer_description_1" in formData && (
                <div>
                  <div className="mb-1.5 text-[12.5px] font-semibold text-ui-t2">Descriere sub ofertă (opțional)</div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {([1, 2, 3] as const).map((n) => (
                      <UiInput
                        key={n}
                        type="text"
                        value={(formData[`offer_description_${n}`] as string | null | undefined) ?? ""}
                        onChange={(e) => setFormData({ ...formData, [`offer_description_${n}`]: e.target.value })}
                        placeholder={`Oferta ${n}: ex. Pentru o singură zonă`}
                        maxLength={60}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-ui-t3">O linie scurtă sub titlul ofertei (max. 60 de caractere). Apare doar în formularul V4 din paginile proprii.</p>
                </div>
              )}

              {textField("order_button_text", "Text buton comandă *", "Plasează comanda!", 30, { className: "max-w-md", hint: "Max. 30 caractere" })}

              <UiField label="Oferta preselectată în formular" className="max-w-md">
                <UiSelect value={formData.default_offer || "offer_1"} onChange={(e) => setFormData({ ...formData, default_offer: e.target.value })}>
                  <option value="offer_1">Oferta 1{formData.offer_heading_1?.trim() ? ` — ${formData.offer_heading_1}` : ""}</option>
                  <option value="offer_2">Oferta 2{formData.offer_heading_2?.trim() ? ` — ${formData.offer_heading_2}` : ""}</option>
                  <option value="offer_3">Oferta 3{formData.offer_heading_3?.trim() ? ` — ${formData.offer_heading_3}` : ""}</option>
                </UiSelect>
              </UiField>
            </UiCard>

            <UiCard className="scroll-mt-20 space-y-4 p-5" id="lp-qty">
              <div>
                <h2 className="text-[15px] font-bold text-ui-t1">Cantități oferte</h2>
                <p className="mt-1 text-[13px] text-ui-t3">Câte bucăți conține fiecare ofertă. SKU-ul produsului e preluat automat.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <UiField label="Cantitate ofertă 1" hint="Numărul de bucăți din oferta 1 (implicit: 1)"><NumberInput value={formData.quantity_offer_1} onChange={(n) => setFormData({ ...formData, quantity_offer_1: n ?? 1 })} decimals={0} min={1} fallback={1} className={numberInputCls} placeholder="1" /></UiField>
                <UiField label="Cantitate ofertă 2" hint="Numărul de bucăți din oferta 2 (implicit: 2)"><NumberInput value={formData.quantity_offer_2} onChange={(n) => setFormData({ ...formData, quantity_offer_2: n ?? 2 })} decimals={0} min={1} fallback={2} className={numberInputCls} placeholder="2" /></UiField>
                <UiField label="Cantitate ofertă 3" hint="Numărul de bucăți din oferta 3 (implicit: 3)"><NumberInput value={formData.quantity_offer_3} onChange={(n) => setFormData({ ...formData, quantity_offer_3: n ?? 3 })} decimals={0} min={1} fallback={3} className={numberInputCls} placeholder="3" /></UiField>
              </div>
            </UiCard>

            <UiCard className="scroll-mt-20 space-y-4 p-5" id="lp-price">
              <h2 className="text-[15px] font-bold text-ui-t1">Prețuri și livrare</h2>
              <UiField label="SRP (preț recomandat) *" hint="Prețul afișat ca preț normal, nepromoțional (max. 999)." className="max-w-xs">
                <NumberInput value={formData.srp} onChange={(n) => setFormData({ ...formData, srp: n ?? 0 })} max={999} className={numberInputCls} placeholder="0.00" />
              </UiField>
              <div className="grid gap-4 sm:grid-cols-3">
                <UiField label="Preț 1 *" hint="O bucată (max. 999)"><NumberInput value={formData.price_1} onChange={(n) => setFormData({ ...formData, price_1: n ?? 0 })} max={999} className={numberInputCls} placeholder="0.00" /></UiField>
                <UiField label="Preț 2 *" hint="Două bucăți (max. 999)"><NumberInput value={formData.price_2} onChange={(n) => setFormData({ ...formData, price_2: n ?? 0 })} max={999} className={numberInputCls} placeholder="0.00" /></UiField>
                <UiField label="Preț 3 *" hint="Trei bucăți (max. 999)"><NumberInput value={formData.price_3} onChange={(n) => setFormData({ ...formData, price_3: n ?? 0 })} max={999} className={numberInputCls} placeholder="0.00" /></UiField>
              </div>
              <UiField label="Preț livrare *" hint="Prețul plătit de client pentru livrare (max. 99)." className="max-w-xs">
                <NumberInput value={formData.shipping_price} onChange={(n) => setFormData({ ...formData, shipping_price: n ?? 0 })} max={99} className={numberInputCls} placeholder="0.00" />
              </UiField>

              <div>
                <div className="mb-1.5 text-[12.5px] font-semibold text-ui-t2">Transport gratuit</div>
                <div className="flex flex-wrap gap-x-6">
                  <UiSwitch checked={formData.free_shipping_offer_1 || false} onChange={(c) => setFormData({ ...formData, free_shipping_offer_1: c })}>Oferta 1</UiSwitch>
                  <UiSwitch checked={formData.free_shipping_offer_2 || false} onChange={(c) => setFormData({ ...formData, free_shipping_offer_2: c })}>Oferta 2</UiSwitch>
                  <UiSwitch checked={formData.free_shipping_offer_3 || false} onChange={(c) => setFormData({ ...formData, free_shipping_offer_3: c })}>Oferta 3</UiSwitch>
                </div>
                <p className="mt-1 text-xs text-ui-t3">Ofertele selectate au transport gratuit (0 lei).</p>
              </div>

              <div className="space-y-1">
                <UiSwitch checked={postSaleActive} onChange={(c) => setFormData({ ...formData, post_purchase_status: c })} disabled={postsaleUpsells.length === 0}>
                  <span><b className="block text-sm font-semibold">Status post-cumpărare</b></span>
                </UiSwitch>
                {postsaleUpsells.length === 0 ? (
                  <p className="flex items-center gap-1.5 pl-[52px] text-xs text-ui-amber-fg"><TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />Trebuie să existe un upsell postsale pentru a activa această opțiune.</p>
                ) : (
                  <p className="pl-[52px] text-xs text-ui-t3">Activ doar dacă există cel puțin un upsell postsale (acum: {postsaleUpsells.length}). Comenzile intră în queue și arată oferta postsale.</p>
                )}
              </div>

              <div>
                <div className="mb-1.5 text-[12.5px] font-semibold text-ui-t2">Afișare reducere în widget</div>
                <div role="group" aria-label="Afișare reducere" className="inline-flex gap-0.5 rounded-[10px] bg-ui-raised p-[3px]">
                  {([["percent", pct ? `REDUCERE ${pct.percent}%` : "REDUCERE %"], ["amount", pct ? `REDUCERE ${pct.amount} LEI` : "REDUCERE LEI"]] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={discountType === value}
                      onClick={() => setFormData({ ...formData, discount_type: value })}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${discountType === value ? "bg-ui-surface text-ui-t1 shadow-sm" : "text-ui-t2 hover:text-ui-t1"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-ui-t3">Valoarea în lei se calculează dinamic: SRP − prețul ofertei selectate.</p>
              </div>
            </UiCard>

            <UiCard className="scroll-mt-20 space-y-4 p-5" id="lp-track">
              <h2 className="text-[15px] font-bold text-ui-t1">Urmărire conversii</h2>
              <UiField label="Facebook Pixel ID" hint="ID-ul Pixel-ului Facebook pentru urmărire." className="max-w-md">
                <UiInput type="text" value={formData.fb_pixel_id || ""} onChange={(e) => setFormData({ ...formData, fb_pixel_id: e.target.value })} placeholder="Lasă gol pentru a folosi setările magazinului." />
              </UiField>
              <UiField label="Conversion API Token" hint="Token-ul API de conversii Facebook." className="max-w-md">
                <UiInput type="password" autoComplete="new-password" value={formData.fb_conversion_token || ""} onChange={(e) => setFormData({ ...formData, fb_conversion_token: e.target.value })} placeholder="Lasă gol pentru a folosi setările magazinului." />
              </UiField>
              <div>
                <UiSwitch checked={formData.client_side_tracking} onChange={(c) => setFormData({ ...formData, client_side_tracking: c })}>
                  <span><b className="block text-sm font-semibold">Tracking client (Facebook Pixel)</b><span className="block text-xs text-ui-t3">Instalează automat codul Pixel Facebook pe site.</span></span>
                </UiSwitch>
                <UiSwitch checked={formData.server_side_tracking} onChange={(c) => setFormData({ ...formData, server_side_tracking: c })}>
                  <span><b className="block text-sm font-semibold">Tracking server (Conversion API)</b><span className="block text-xs text-ui-t3">Activează urmărirea conversiilor server-side.</span></span>
                </UiSwitch>
              </div>
            </UiCard>
          </div>

          <LandingFormSummary
            headings={[formData.offer_heading_1 ?? "", formData.offer_heading_2 ?? "", formData.offer_heading_3 ?? ""]}
            numerals={[formData.numeral_1 ?? "", formData.numeral_2 ?? "", formData.numeral_3 ?? ""]}
            prices={[formData.price_1, formData.price_2, formData.price_3]}
            free={[!!formData.free_shipping_offer_1, !!formData.free_shipping_offer_2, !!formData.free_shipping_offer_3]}
            srp={formData.srp}
            shipping={formData.shipping_price}
            discountType={discountType}
            buttonText={formData.order_button_text ?? ""}
            preselected={formData.default_offer || "offer_1"}
            quantities={[formData.quantity_offer_1 ?? 1, formData.quantity_offer_2 ?? 2, formData.quantity_offer_3 ?? 3]}
          />
        </div>

        {message && <UiBanner tone={message.type} className="mt-4">{message.text}</UiBanner>}

        {/* Action bar stays in view while the long form is scrolled */}
        <div className="sticky bottom-0 z-20 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-ui-line bg-ui-surface/95 p-3 shadow-ui backdrop-blur">
          <Link href="/admin/landing-pages" className="inline-flex h-11 items-center rounded-[9px] bg-ui-raised px-5 text-sm font-semibold text-ui-t1 no-underline hover:bg-ui-line">Anulează</Link>
          <div className="flex flex-wrap gap-2">
            <UiButton size="lg" onClick={handleToggleStatus}>
              {formData.status === "published" ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
              {formData.status === "published" ? "Marchează ca Draft" : "Publică"}
            </UiButton>
            <UiButton type="submit" variant="primary" size="lg" loading={isSaving}>{isSaving ? "Se salvează..." : "Salvează modificările"}</UiButton>
          </div>
        </div>
      </form>
    </div>
  );
}
