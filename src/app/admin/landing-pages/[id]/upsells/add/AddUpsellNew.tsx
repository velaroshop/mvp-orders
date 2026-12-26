"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CircleCheck, FileText } from "lucide-react";
import ImageUploadInput from "@/app/admin/components/ImageUploadInput";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiSelect, UiTextarea } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiSwitch from "@/components/ui-new/Switch";

interface Product {
  id: string;
  name: string;
  sku?: string;
  status?: string;
}

interface LandingPage {
  id: string;
  slug: string;
  title?: string;
  name?: string;
}

interface UpsellFormData {
  landing_page_id: string;
  type: "presale" | "postsale";
  product_id: string;
  title: string;
  description: string;
  quantity: number;
  srp: string;
  price: string;
  media_url: string;
  active: boolean;
  display_order: number;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <UiCard className="space-y-4 p-5">
      <h2 className="text-[15px] font-bold text-ui-t1">{title}</h2>
      {children}
    </UiCard>
  );
}

export default function AddUpsellNew() {
  const { data: session } = useSession();
  const router = useRouter();
  const params = useParams();
  const landingPageId = params.id as string;
  const activePlan = (session?.user as { activePlan?: string } | undefined)?.activePlan || "pro";

  // Redirect basic plan users away from upsell creation
  useEffect(() => {
    if (activePlan === "basic") {
      router.push("/admin/landing-pages");
    }
  }, [activePlan, router]);

  // Get type from URL query parameter
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const typeParam = searchParams?.get("type");
  const initialType = (typeParam === "presale" || typeParam === "postsale") ? typeParam : "presale";

  const [products, setProducts] = useState<Product[]>([]);
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);

  const [formData, setFormData] = useState<UpsellFormData>({
    landing_page_id: landingPageId || "",
    type: initialType,
    product_id: "",
    title: "",
    description: "",
    quantity: 1,
    srp: "",
    price: "",
    media_url: "",
    active: true,
    display_order: 0,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchProducts();
    fetchLandingPages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new upsell goes last in its list (the order is changed afterwards by drag and drop)
  useEffect(() => {
    if (!formData.landing_page_id) return;
    let cancelled = false;
    fetch(`/api/upsells?landing_page_id=${formData.landing_page_id}&type=${formData.type}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const orders = (data.upsells || []).map((u: { display_order: number }) => Number(u.display_order) || 0);
        setFormData((prev) => ({ ...prev, display_order: orders.length ? Math.max(...orders) + 1 : 0 }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [formData.landing_page_id, formData.type]);

  async function fetchProducts() {
    try {
      const response = await fetch("/api/products?forUpsells=1");
      if (response.ok) {
        const data = await response.json();
        setProducts(data.products || []);
      }
    } catch (err) {
      console.error("Error fetching products:", err);
    }
  }

  async function fetchLandingPages() {
    try {
      const response = await fetch("/api/landing-pages");
      if (response.ok) {
        const data = await response.json();
        setLandingPages(data.landingPages || []);

      }
    } catch (err) {
      console.error("Error fetching landing pages:", err);
    }
  }

  function validateForm(): boolean {
    const newErrors: Record<string, string> = {};

    if (!formData.landing_page_id) {
      newErrors.landing_page_id = "Pagina de vânzare e obligatorie.";
    }
    if (!formData.product_id) {
      newErrors.product_id = "Alege un produs.";
    }
    if (!formData.title.trim()) {
      newErrors.title = "Titlul e obligatoriu.";
    }
    if (formData.quantity < 1) {
      newErrors.quantity = "Cantitatea trebuie să fie cel puțin 1.";
    }
    if (!formData.srp || parseFloat(formData.srp) < 0) {
      newErrors.srp = "SRP-ul e obligatoriu.";
    }
    if (!formData.price || parseFloat(formData.price) < 0) {
      newErrors.price = "Prețul e obligatoriu.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!validateForm()) {
      setMessage({ type: "error", text: "Corectează erorile înainte de a trimite." });
      return;
    }

    setIsSaving(true);
    setMessage(null);

    try {
      const response = await fetch("/api/upsells", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          landing_page_id: formData.landing_page_id,
          type: formData.type,
          product_id: formData.product_id,
          title: formData.title,
          description: formData.description || null,
          quantity: parseInt(formData.quantity.toString()),
          srp: parseFloat(formData.srp),
          price: parseFloat(formData.price),
          media_url: formData.media_url || null,
          active: formData.active,
          display_order: parseInt(formData.display_order.toString()),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Nu s-a putut crea upsell-ul");
      }

      setMessage({ type: "success", text: "Upsell creat cu succes!" });

      setTimeout(() => {
        router.push("/admin/landing-pages");
      }, 1000);
    } catch (error) {
      console.error("Error creating upsell:", error);
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Nu s-a putut crea upsell-ul",
      });
    } finally {
      setIsSaving(false);
    }
  }

  const filteredProducts = products.filter((p) => {
    // Only show active products
    if (p.status !== "active") return false;

    // Filter by search
    return p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(productSearch.toLowerCase()));
  });

  const selectedProduct = products.find((p) => p.id === formData.product_id);
  const selectedLandingPage = landingPages.find((lp) => lp.id === formData.landing_page_id);

  const post = formData.type === "postsale";
  const qty = formData.quantity >= 1 ? formData.quantity : 1;
  const priceNumber = formData.price === "" ? null : parseFloat(formData.price);
  const srpNumber = formData.srp === "" ? null : parseFloat(formData.srp);
  const rf = (n: number) => n.toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const typeCards: { value: "presale" | "postsale"; title: string; text: string }[] = [
    { value: "presale", title: "Presale", text: "Apare în formular, înainte de comandă." },
    { value: "postsale", title: "Postsale", text: "Apare după plasarea comenzii." },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/admin/landing-pages" className="inline-flex items-center gap-1.5 text-[13px] text-ui-t3 hover:text-ui-t1"><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Înapoi la pagini</Link>
        <h1 className="mt-1.5 text-[22px] font-bold text-ui-t1">Adaugă upsell</h1>
        <p className="mt-0.5 text-sm text-ui-t3">Creează un upsell presale sau postsale</p>
      </div>

      {message && <UiBanner tone={message.type === "success" ? "success" : "error"}>{message.text}</UiBanner>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Section title="Informații de bază">
          <div>
            <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Landing page</div>
            {selectedLandingPage ? (
              <div className="flex items-center gap-2.5 rounded-xl bg-ui-raised p-3">
                <FileText className="h-4 w-4 shrink-0 text-ui-t3" aria-hidden="true" />
                <p className="min-w-0 text-sm text-ui-t1"><b>{selectedLandingPage.name || selectedLandingPage.slug}</b> <small className="font-mono text-xs text-ui-t3">/{selectedLandingPage.slug}</small></p>
              </div>
            ) : (
              <div className="rounded-xl bg-ui-raised p-3">
                <p className="text-sm italic text-ui-t3">Se încarcă pagina de vânzare...</p>
              </div>
            )}
          </div>

          <div>
            <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Tip *</div>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Tip upsell">
              {typeCards.map((card) => (
                <button
                  key={card.value}
                  type="button"
                  role="radio"
                  aria-checked={formData.type === card.value}
                  onClick={() => setFormData({ ...formData, type: card.value })}
                  className={`flex flex-col gap-0.5 rounded-xl border p-3 text-left transition-colors ${formData.type === card.value ? "border-ui-accent bg-ui-accent-bg" : "border-ui-line2 hover:bg-ui-raised"}`}
                >
                  <b className={`text-sm ${formData.type === card.value ? "text-ui-accent-fg" : "text-ui-t1"}`}>{card.title}</b>
                  <span className="text-xs text-ui-t3">{card.text}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <UiField label="Produs *" htmlFor="upsell-product" hint="Apar doar produsele active." error={errors.product_id || undefined}>
              <div className="relative">
                <UiInput
                  id="upsell-product"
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
                  invalid={!!errors.product_id}
                  autoComplete="off"
                />
                {showProductDropdown && filteredProducts.length > 0 && (
                  <div className="absolute z-10 mt-1 max-h-52 w-full overflow-auto rounded-xl border border-ui-line2 bg-ui-surface shadow-ui">
                    {filteredProducts.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          setFormData({ ...formData, product_id: product.id });
                          setProductSearch(product.name);
                          setShowProductDropdown(false);
                          setErrors({ ...errors, product_id: "" });
                        }}
                        className="w-full border-b border-ui-line px-3 py-2 text-left text-sm text-ui-t1 last:border-b-0 hover:bg-ui-raised"
                      >
                        <div className="font-semibold">{product.name}</div>
                        {product.sku && <div className="text-xs text-ui-t3">SKU: {product.sku}</div>}
                      </button>
                    ))}
                  </div>
                )}
                {showProductDropdown && filteredProducts.length === 0 && productSearch && (
                  <div className="absolute z-10 mt-1 w-full rounded-xl border border-ui-line2 bg-ui-surface p-3 shadow-ui">
                    <p className="text-xs italic text-ui-t3">Niciun produs activ găsit</p>
                  </div>
                )}
              </div>
            </UiField>
            {formData.product_id && selectedProduct && (
              <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-ui-green-bg p-2.5 text-ui-green-fg">
                <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="text-sm"><b>{selectedProduct.name}</b>{selectedProduct.sku && <small className="ml-1.5 text-xs opacity-80">SKU: {selectedProduct.sku}</small>}</p>
              </div>
            )}
          </div>

          <UiField label="Titlu *" error={errors.title || undefined}>
            <UiInput
              type="text"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                setErrors({ ...errors, title: "" });
              }}
              placeholder="Titlul upsell-ului"
              invalid={!!errors.title}
            />
          </UiField>

          {post && (
            <UiField label="Descriere">
              <UiTextarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Descriere (opțional)"
                rows={3}
              />
            </UiField>
          )}
        </Section>

        <Section title="Cantitate și preț">
          <div className="grid gap-4 md:grid-cols-3">
            <UiField label="Cantitate *" error={errors.quantity || undefined}>
              <UiInput
                type="number"
                min="1"
                value={formData.quantity}
                onChange={(e) => {
                  setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 });
                  setErrors({ ...errors, quantity: "" });
                }}
                invalid={!!errors.quantity}
              />
            </UiField>
            <UiField
              label="SRP ofertă (RON) *"
              hint="Prețul de listă pentru toată oferta. Se afișează tăiat, așa cum îl scrii: nu se înmulțește cu cantitatea."
              error={errors.srp || undefined}
            >
              <UiInput
                type="number"
                step="0.01"
                min="0"
                value={formData.srp}
                onChange={(e) => {
                  setFormData({ ...formData, srp: e.target.value });
                  setErrors({ ...errors, srp: "" });
                }}
                placeholder="0.00"
                invalid={!!errors.srp}
              />
            </UiField>
            <UiField label="Preț pe bucată (RON) *" hint="Clientul plătește prețul pe bucată × cantitatea." error={errors.price || undefined}>
              <UiInput
                type="number"
                step="0.01"
                min="0"
                disabled={formData.type === "presale" && formData.price === "0"}
                value={formData.price}
                onChange={(e) => {
                  setFormData({ ...formData, price: e.target.value });
                  setErrors({ ...errors, price: "" });
                }}
                placeholder="0.00"
                invalid={!!errors.price}
              />
            </UiField>
          </div>
          {formData.type === "presale" && (
            <UiSwitch
              checked={formData.price === "0"}
              onChange={(checked) => {
                setFormData({ ...formData, price: checked ? "0" : "" });
                setErrors({ ...errors, price: "" });
              }}
            >
              Ofertă gratuită (se afișează GRATIS, iar prețul devine 0)
            </UiSwitch>
          )}
          {priceNumber !== null && !Number.isNaN(priceNumber) && (
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl bg-ui-raised px-4 py-3">
              <div>
                <div className="text-xs text-ui-t3">Clientul plătește</div>
                <div className="text-xl font-bold tabular-nums text-ui-green-fg">{priceNumber === 0 ? "GRATIS" : `${qty} × ${rf(priceNumber)} = ${rf(qty * priceNumber)} RON`}</div>
              </div>
              {srpNumber !== null && !Number.isNaN(srpNumber) && srpNumber > 0 && (
                <div className="text-right">
                  <div className="text-xs text-ui-t3">SRP afișat tăiat</div>
                  <div className="text-base font-bold tabular-nums text-ui-t3 line-through">{rf(srpNumber)} RON</div>
                </div>
              )}
            </div>
          )}
        </Section>

        <Section title="Media și setări">
          <div>
            <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Imagine / media</div>
            <div>
              <ImageUploadInput
                look="new"
                value={formData.media_url}
                onChange={(url) => setFormData({ ...formData, media_url: url })}
                uploadContext={`upsells/${landingPageId}`}
                maxWidth={formData.type === "postsale" ? 800 : 400}
                maxHeight={formData.type === "postsale" ? 800 : 400}
                quality={0.7}
              />
            </div>
            <p className="mt-[5px] text-xs text-ui-t3">
              {formData.type === "postsale"
                ? "Se afișează întreagă (fără tăiere), la ~370 px lățime pe telefon. Recomandat 1:1 sau 4:3, minim 740 px lățime. Se redimensionează automat la maxim 800 px."
                : "Miniatură mică, se redimensionează automat la maxim 400 px. Recomandat 1:1."}
            </p>
          </div>

          <UiSwitch checked={formData.active} onChange={(checked) => setFormData({ ...formData, active: checked })}>
            Activ
          </UiSwitch>
        </Section>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link href="/admin/landing-pages" className="inline-flex h-11 items-center justify-center rounded-[9px] bg-ui-raised px-5 text-sm font-semibold text-ui-t1 hover:bg-ui-line sm:h-[38px]">
            Renunță
          </Link>
          <UiButton type="submit" variant="primary" size="lg" className="sm:!h-[38px]" disabled={isSaving}>
            {isSaving ? "Se creează..." : "Creează upsell-ul"}
          </UiButton>
        </div>
      </form>
    </div>
  );
}
