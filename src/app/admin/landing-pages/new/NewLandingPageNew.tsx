"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import NumberInput from "@/components/ui/NumberInput";
import { ArrowLeft, CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiSwitch from "@/components/ui-new/Switch";
import LandingFormSummary from "../LandingFormSummary";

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

export default function NewLandingPageNew() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [isLoadingStores, setIsLoadingStores] = useState(true);
  
  const [formData, setFormData] = useState({
    // Basic Info
    productId: "",
    storeId: "",
    name: "",
    slug: "",
    thankYouPath: "thank-you",
    // Offer Settings (with defaults)
    offerHeading1: "Ieftin",
    offerHeading2: "Avantajos",
    offerHeading3: "Super ofertă",
    numeral1: "1 bucată",
    numeral2: "Două bucăți",
    numeral3: "Trei bucăți",
    orderButtonText: "Plasează comanda!",
    // Pricing
    srp: "",
    price1: "",
    price2: "",
    price3: "",
    shippingPrice: "",
    freeShippingOffer1: false,
    freeShippingOffer2: false,
    freeShippingOffer3: false,
    postPurchaseStatus: false,
    // Conversion Tracking
    fbPixelId: "",
    fbConversionToken: "",
    clientSideTracking: false,
    serverSideTracking: false,
    // Variations
    variationsLabel: "",
    // Discount display
    discountType: "percent" as "percent" | "amount",
  });

  const [isSaving, setIsSaving] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitTried, setSubmitTried] = useState(false);
  const REQUIRED_KEYS = ["thankYouPath", "offerHeading1", "offerHeading2", "offerHeading3", "numeral1", "numeral2", "numeral3", "orderButtonText"];
  const isBlank = (k: string) => !String((formData as Record<string, unknown>)?.[k] ?? "").trim();
  const bad = (k: string) => (touched[k] || submitTried) && isBlank(k);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [storeSearch, setStoreSearch] = useState("");
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [slugUsedBy, setSlugUsedBy] = useState<string | null>(null);
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [showStoreDropdown, setShowStoreDropdown] = useState(false);
  const [selectedProductVariationsCount, setSelectedProductVariationsCount] = useState(0);

  useEffect(() => {
    fetchProducts();
    fetchStores();
  }, []);

  useEffect(() => {
    const slug = formData.slug.trim();
    if (!slug) {
      setSlugStatus("idle");
      setSlugUsedBy(null);
      return;
    }
    setSlugStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/landing-pages/check-slug?slug=${encodeURIComponent(slug)}`);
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
  }, [formData.slug]);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      const response = await fetch("/api/landing-pages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          srp: parseFloat(formData.srp),
          price1: parseFloat(formData.price1),
          price2: parseFloat(formData.price2),
          price3: parseFloat(formData.price3),
          shippingPrice: parseFloat(formData.shippingPrice),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const errorMsg = data.details 
          ? `${data.error}: ${data.details}` 
          : data.error || "Failed to create landing page";
        throw new Error(errorMsg);
      }

      setMessage({ type: "success", text: "Pagina a fost creată cu succes!" });

      setTimeout(() => {
        router.push("/admin/landing-pages");
      }, 1000);
    } catch (error) {
      console.error("Error creating landing page:", error);
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Eroare la crearea paginii",
      });
    } finally {
      setIsSaving(false);
    }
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
  const selectedProduct = products.find((p) => p.id === formData.productId);
  const selectedStore = stores.find((s) => s.id === formData.storeId);
  const dropdown = "absolute z-10 mt-1 max-h-52 w-full overflow-auto rounded-xl border border-ui-line2 bg-ui-surface shadow-ui";
  const dropdownItem = "w-full border-b border-ui-line px-3 py-2 text-left text-sm text-ui-t1 last:border-b-0 hover:bg-ui-raised";
  const required = (key: string) => (bad(key) ? "Câmpul este obligatoriu" : undefined);
  const textField = (key: "offerHeading1" | "offerHeading2" | "offerHeading3" | "numeral1" | "numeral2" | "numeral3" | "orderButtonText" | "thankYouPath", label: string, placeholder: string, maxLength: number, extra?: { className?: string; hint?: string }) => (
    <UiField label={label} error={required(key)} hint={extra?.hint} className={extra?.className}>
      <UiInput
        type="text"
        id={`field-${key}`}
        value={formData[key]}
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
  const pct = (() => {
    const srp = Number(formData.srp) || 0;
    const price1 = Number(formData.price1) || 0;
    return srp > 0 && price1 > 0 ? { percent: Math.round(((srp - price1) / srp) * 100), amount: Math.round(srp - price1) } : null;
  })();

  return (
    <div className="mx-auto max-w-[1160px] space-y-4">
      <div>
        <Link href="/admin/landing-pages" className="inline-flex items-center gap-1.5 text-[13px] text-ui-t3 hover:text-ui-t1"><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Înapoi la pagini</Link>
        <h1 className="mt-1.5 text-[22px] font-bold text-ui-t1">Pagină de vânzare nouă</h1>
        <p className="mt-0.5 text-sm text-ui-t3">Adaugă o pagină nouă pentru produsul tău</p>
      </div>

      <nav className="flex flex-wrap gap-1.5" aria-label="Secțiuni">
        {[["lp-base", "Informații de bază"], ["lp-offers", "Oferte"], ["lp-price", "Prețuri și livrare"], ["lp-track", "Urmărire"]].map(([id, label]) => (
          <button key={id} type="button" onClick={() => goTo(id)} className="rounded-full bg-ui-raised px-3 py-1.5 text-[13px] font-medium text-ui-t2 hover:bg-ui-line hover:text-ui-t1">{label}</button>
        ))}
      </nav>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
          <div className="flex min-w-0 flex-col gap-4">
            <UiCard className="scroll-mt-20 space-y-4 p-5" id="lp-base">
              <h2 className="text-[15px] font-bold text-ui-t1">Informații de bază</h2>

              {/* Product */}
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
                              setFormData({ ...formData, productId: product.id });
                              setProductSearch(product.name);
                              setShowProductDropdown(false);
                              // Check if product has variations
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
                {selectedProduct && (
                  <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-ui-green-bg p-2.5 text-ui-green-fg">
                    <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <p className="text-sm"><b>{selectedProduct.name}</b>{selectedProduct.sku && <small className="ml-1.5 text-xs opacity-80">SKU: {selectedProduct.sku}</small>}</p>
                  </div>
                )}
              </div>

              {/* Variations label: only when the selected product has variations */}
              {selectedProductVariationsCount > 0 && (
                <UiField label="Etichetă variații" hint={<>Text afișat clientului deasupra selectorului de variații. Gol = „Alege varianta”. <span className="tabular-nums">{formData.variationsLabel.length}/60</span></>}>
                  <UiInput
                    type="text"
                    value={formData.variationsLabel}
                    onChange={(e) => setFormData({ ...formData, variationsLabel: e.target.value })}
                    placeholder="ex. Alege culorile dorite"
                    maxLength={60}
                  />
                </UiField>
              )}

              {/* Store */}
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
                              setFormData({ ...formData, storeId: store.id });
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
                {selectedStore && (
                  <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-ui-green-bg p-2.5 text-ui-green-fg">
                    <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <p className="text-sm font-semibold">{selectedStore.url}</p>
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
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase().replace(/\s+/g, "-") })}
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

              {textField("thankYouPath", "Thank You Path *", "thank-you", 30, {
                hint: `„thank-you” înseamnă că pagina de mulțumire e ${storeUrl || "magazinul-tau.ro"}/${formData.thankYouPath || "…"}.`,
              })}
            </UiCard>

            <UiCard className="scroll-mt-20 space-y-4 p-5" id="lp-offers">
              <h2 className="text-[15px] font-bold text-ui-t1">Setări oferte</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                {textField("offerHeading1", "Titlu ofertă 1 *", "Ieftin", 16)}
                {textField("offerHeading2", "Titlu ofertă 2 *", "Avantajos", 16)}
                {textField("offerHeading3", "Titlu ofertă 3 *", "Super ofertă", 16)}
              </div>
              <p className="-mt-2 text-xs text-ui-t3">Max. 16 caractere fiecare</p>
              <div className="grid gap-4 sm:grid-cols-3">
                {textField("numeral1", "Numeral 1 *", "1 bucată", 20)}
                {textField("numeral2", "Numeral 2 *", "Două bucăți", 20)}
                {textField("numeral3", "Numeral 3 *", "Trei bucăți", 20)}
              </div>
              <p className="-mt-2 text-xs text-ui-t3">Max. 20 caractere fiecare</p>
              {textField("orderButtonText", "Text buton comandă *", "Plasează comanda!", 30, { className: "max-w-md", hint: "Max. 30 caractere" })}
            </UiCard>

            <UiCard className="scroll-mt-20 space-y-4 p-5" id="lp-price">
              <h2 className="text-[15px] font-bold text-ui-t1">Prețuri și livrare</h2>
              <UiField label="SRP (preț recomandat) *" hint="Prețul afișat ca preț normal, nepromoțional (max. 999)." className="max-w-xs">
                <NumberInput value={formData.srp} onChange={(n) => setFormData({ ...formData, srp: n === null ? "" : String(n) })} max={999} className={numberInputCls} placeholder="0.00" />
              </UiField>
              <div className="grid gap-4 sm:grid-cols-3">
                <UiField label="Preț 1 *" hint="O bucată (max. 999)"><NumberInput value={formData.price1} onChange={(n) => setFormData({ ...formData, price1: n === null ? "" : String(n) })} max={999} className={numberInputCls} placeholder="0.00" /></UiField>
                <UiField label="Preț 2 *" hint="Două bucăți (max. 999)"><NumberInput value={formData.price2} onChange={(n) => setFormData({ ...formData, price2: n === null ? "" : String(n) })} max={999} className={numberInputCls} placeholder="0.00" /></UiField>
                <UiField label="Preț 3 *" hint="Trei bucăți (max. 999)"><NumberInput value={formData.price3} onChange={(n) => setFormData({ ...formData, price3: n === null ? "" : String(n) })} max={999} className={numberInputCls} placeholder="0.00" /></UiField>
              </div>
              <UiField label="Preț livrare *" hint="Prețul plătit de client pentru livrare (max. 99)." className="max-w-xs">
                <NumberInput value={formData.shippingPrice} onChange={(n) => setFormData({ ...formData, shippingPrice: n === null ? "" : String(n) })} max={99} className={numberInputCls} placeholder="0.00" />
              </UiField>

              <div>
                <div className="mb-1.5 text-[12.5px] font-semibold text-ui-t2">Transport gratuit</div>
                <div className="flex flex-wrap gap-x-6">
                  <UiSwitch checked={formData.freeShippingOffer1} onChange={(c) => setFormData({ ...formData, freeShippingOffer1: c })}>Oferta 1</UiSwitch>
                  <UiSwitch checked={formData.freeShippingOffer2} onChange={(c) => setFormData({ ...formData, freeShippingOffer2: c })}>Oferta 2</UiSwitch>
                  <UiSwitch checked={formData.freeShippingOffer3} onChange={(c) => setFormData({ ...formData, freeShippingOffer3: c })}>Oferta 3</UiSwitch>
                </div>
                <p className="mt-1 text-xs text-ui-t3">Ofertele selectate au transport gratuit (0 lei).</p>
              </div>

              <div className="space-y-1">
                <UiSwitch checked={false} onChange={() => {}} disabled>
                  <span><b className="block text-sm font-semibold">Status post-cumpărare</b></span>
                </UiSwitch>
                <p className="flex items-center gap-1.5 pl-[52px] text-xs text-ui-amber-fg"><TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />Adaugă un upsell postsale după crearea paginii ca să poți activa această opțiune.</p>
              </div>

              <div>
                <div className="mb-1.5 text-[12.5px] font-semibold text-ui-t2">Afișare reducere în widget</div>
                <div role="group" aria-label="Afișare reducere" className="inline-flex gap-0.5 rounded-[10px] bg-ui-raised p-[3px]">
                  {([["percent", pct ? `REDUCERE ${pct.percent}%` : "REDUCERE %"], ["amount", pct ? `REDUCERE ${pct.amount} LEI` : "REDUCERE LEI"]] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={formData.discountType === value}
                      onClick={() => setFormData({ ...formData, discountType: value })}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${formData.discountType === value ? "bg-ui-surface text-ui-t1 shadow-sm" : "text-ui-t2 hover:text-ui-t1"}`}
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
                <UiInput type="text" value={formData.fbPixelId} onChange={(e) => setFormData({ ...formData, fbPixelId: e.target.value })} placeholder="Lasă gol pentru a folosi setările magazinului." />
              </UiField>
              <UiField label="Conversion API Token" hint="Token-ul API de conversii Facebook." className="max-w-md">
                <UiInput type="password" autoComplete="new-password" value={formData.fbConversionToken} onChange={(e) => setFormData({ ...formData, fbConversionToken: e.target.value })} placeholder="Lasă gol pentru a folosi setările magazinului." />
              </UiField>
              <div>
                <UiSwitch checked={formData.clientSideTracking} onChange={(c) => setFormData({ ...formData, clientSideTracking: c })}>
                  <span><b className="block text-sm font-semibold">Tracking client (Facebook Pixel)</b><span className="block text-xs text-ui-t3">Instalează automat codul Pixel Facebook pe site.</span></span>
                </UiSwitch>
                <UiSwitch checked={formData.serverSideTracking} onChange={(c) => setFormData({ ...formData, serverSideTracking: c })}>
                  <span><b className="block text-sm font-semibold">Tracking server (Conversion API)</b><span className="block text-xs text-ui-t3">Activează urmărirea conversiilor server-side.</span></span>
                </UiSwitch>
              </div>
            </UiCard>
          </div>

          <LandingFormSummary
            headings={[formData.offerHeading1, formData.offerHeading2, formData.offerHeading3]}
            numerals={[formData.numeral1, formData.numeral2, formData.numeral3]}
            prices={[formData.price1, formData.price2, formData.price3]}
            free={[formData.freeShippingOffer1, formData.freeShippingOffer2, formData.freeShippingOffer3]}
            srp={formData.srp}
            shipping={formData.shippingPrice}
            discountType={formData.discountType}
            buttonText={formData.orderButtonText}
          />
        </div>

        {message && <UiBanner tone={message.type} className="mt-4">{message.text}</UiBanner>}

        {/* Action bar stays in view while the long form is scrolled */}
        <div className="sticky bottom-0 z-20 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-ui-line bg-ui-surface/95 p-3 shadow-ui backdrop-blur">
          <UiButton size="lg" onClick={() => router.back()}>Anulează</UiButton>
          <UiButton type="submit" variant="primary" size="lg" loading={isSaving}>{isSaving ? "Se creează..." : "Creează pagina"}</UiButton>
        </div>
      </form>
    </div>
  );
}
