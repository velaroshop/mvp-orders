"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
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
    <div className="space-y-4 border-b border-ui-line p-5 last:border-b-0">
      <h2 className="text-[13px] font-bold uppercase tracking-wide text-ui-t2">{title}</h2>
      {children}
    </div>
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
      newErrors.landing_page_id = "Landing page is required";
    }
    if (!formData.product_id) {
      newErrors.product_id = "Product is required";
    }
    if (!formData.title.trim()) {
      newErrors.title = "Title is required";
    }
    if (formData.quantity < 1) {
      newErrors.quantity = "Quantity must be at least 1";
    }
    if (!formData.srp || parseFloat(formData.srp) < 0) {
      newErrors.srp = "SRP is required and must be positive";
    }
    if (!formData.price || parseFloat(formData.price) < 0) {
      newErrors.price = "Price is required and must be positive";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!validateForm()) {
      setMessage({ type: "error", text: "Please fix the errors before submitting" });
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
        throw new Error(data.error || "Failed to create upsell");
      }

      setMessage({ type: "success", text: "Upsell created successfully!" });

      setTimeout(() => {
        router.push("/admin/landing-pages");
      }, 1000);
    } catch (error) {
      console.error("Error creating upsell:", error);
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to create upsell",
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

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/admin/landing-pages" className="text-[13px] text-ui-t3 hover:text-ui-t1">← Pagini de vânzare</Link>
        <h1 className="mt-1 text-[22px] font-bold text-ui-t1">Add Upsell</h1>
        <p className="mt-0.5 text-sm text-ui-t3">Create a new presale or postsale upsell</p>
      </div>

      {message && <UiBanner tone={message.type === "success" ? "success" : "error"}>{message.text}</UiBanner>}

      <UiCard className="overflow-hidden">
        <form onSubmit={handleSubmit}>
          <Section title="Basic Information">
            <div>
              <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Landing Page</div>
              {selectedLandingPage ? (
                <div className="rounded-xl border border-ui-green-fg/30 bg-ui-green-bg p-3">
                  <p className="text-sm font-semibold text-ui-green-fg">{selectedLandingPage.name || selectedLandingPage.slug}</p>
                  <p className="mt-0.5 text-xs text-ui-green-fg/80">/{selectedLandingPage.slug}</p>
                </div>
              ) : (
                <div className="rounded-xl border border-ui-line bg-ui-raised p-3">
                  <p className="text-sm italic text-ui-t3">Loading landing page...</p>
                </div>
              )}
            </div>

            <UiField label="Type *" hint="Pre-sale upsells appear before the main offer, post-sale appear after">
              <UiSelect value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value as "presale" | "postsale" })}>
                <option value="presale">Pre-sale</option>
                <option value="postsale">Post-sale</option>
              </UiSelect>
            </UiField>

            <div>
              <UiField label="Product *" htmlFor="upsell-product" error={errors.product_id || undefined}>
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
                    placeholder="Search for product..."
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
                      <p className="text-xs italic text-ui-t3">No active products found</p>
                    </div>
                  )}
                </div>
              </UiField>
              {formData.product_id && selectedProduct && (
                <div className="mt-2 rounded-xl border border-ui-line bg-ui-raised p-2.5">
                  <p className="text-sm font-semibold text-ui-t1">{selectedProduct.name}</p>
                  {selectedProduct.sku && <p className="mt-0.5 text-xs text-ui-t3">SKU: {selectedProduct.sku}</p>}
                </div>
              )}
            </div>

            <UiField label="Title *" error={errors.title || undefined}>
              <UiInput
                type="text"
                value={formData.title}
                onChange={(e) => {
                  setFormData({ ...formData, title: e.target.value });
                  setErrors({ ...errors, title: "" });
                }}
                placeholder="Enter upsell title"
                invalid={!!errors.title}
              />
            </UiField>

            {formData.type === "postsale" && (
              <UiField label="Description">
                <UiTextarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter upsell description (optional)"
                  rows={3}
                />
              </UiField>
            )}

            <UiField label="Quantity *" error={errors.quantity || undefined}>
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
          </Section>

          <Section title="Pricing">
            <div className="grid gap-4 md:grid-cols-2">
              <UiField
                label="SRP ofertă (preț de listă pentru toată oferta) *"
                hint="Se afișează tăiat, așa cum îl scrii: nu se înmulțește cu cantitatea."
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
              <UiField
                label="Preț pe bucată *"
                hint="Clientul plătește prețul pe bucată × cantitatea."
                error={errors.price || undefined}
              >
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
                Ofertă gratuită (se afișează GRATIS, prețul devine 0)
              </UiSwitch>
            )}
          </Section>

          <Section title="Media & Settings">
            <div>
              <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Media URL</div>
              <div className="classic-skin">
                <ImageUploadInput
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
              Active
            </UiSwitch>
          </Section>

          <div className="flex flex-col-reverse gap-2 p-5 sm:flex-row sm:justify-end">
            <Link href="/admin/landing-pages" className="inline-flex h-11 items-center justify-center rounded-[9px] bg-ui-raised px-5 text-sm font-semibold text-ui-t1 hover:bg-ui-line sm:h-[38px]">
              Cancel
            </Link>
            <UiButton type="submit" variant="primary" size="lg" className="sm:!h-[38px]" disabled={isSaving}>
              {isSaving ? "Creating..." : "Create Upsell"}
            </UiButton>
          </div>
        </form>
      </UiCard>
    </div>
  );
}
