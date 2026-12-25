"use client";

import { useState, useEffect, useRef } from "react";
import type { PartialOrder, OfferCode, PartialOrderStatus } from "@/lib/types";
import { Check, CircleCheck, CircleX, MapPin, NotebookPen, Pencil, Phone, Save, ShoppingBag, TriangleAlert, User, X } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiModal from "@/components/ui-new/Modal";
import type { ConfirmPartialData } from "../ConfirmPartialOrderModal";

const STATUS_ACTIONS: { status: PartialOrderStatus; label: string; className: string }[] = [
  { status: "call_later", label: "Sună mai târziu", className: "bg-ui-purple-bg text-ui-purple-fg" },
  { status: "refused", label: "Refuză", className: "bg-ui-red-bg text-ui-red-fg" },
  { status: "unanswered", label: "Fără răspuns", className: "bg-ui-orange-bg text-ui-orange-fg" },
  { status: "duplicate", label: "Duplicat", className: "bg-ui-amber-bg text-ui-amber-fg" },
];

interface UpsellRow {
  upsellId?: string | null;
  title: string;
  productName?: string;
  productSku?: string | null;
  quantity: number;
  price: number;
  type: string;
}

interface ProductOption {
  id: string;
  name: string;
  sku: string | null;
}

interface ConfirmPartialOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: ConfirmPartialData) => void;
  onStatusChange: (status: PartialOrderStatus) => Promise<void>;
  onPhoneSaved?: () => void; // the corrected phone number was saved on the partial order
  statusLabel?: string; // current status of the partial order
  partialOrder: PartialOrder | null;
  isConfirming: boolean;
}

const money = (n: number) => `${n.toFixed(2)} RON`;
const normalizeUpsells = (rows: UpsellRow[]) =>
  JSON.stringify(rows.map((u) => [u.upsellId ?? null, u.title, u.quantity, u.price, u.productSku ?? null]));

// Starting values of the order lines: what the server would charge for the offer the customer picked
function initialLines(partial: PartialOrder) {
  const offer = partial.offers?.find((o) => o.code === partial.offerCode);
  const rawUpsells = Array.isArray(partial.upsells) ? (partial.upsells as unknown as Record<string, unknown>[]) : [];
  return {
    quantity: offer?.quantity ?? partial.productQuantity ?? 1,
    productTotal: offer?.price ?? partial.subtotal ?? 0,
    shippingCost: partial.landingShippingCost ?? partial.shippingCost ?? 0,
    upsells: rawUpsells.map((u): UpsellRow => ({
      upsellId: (u.upsellId ?? u.id ?? null) as string | null,
      title: String(u.title || u.productName || "Upsell"),
      productName: u.productName as string | undefined,
      productSku: (u.productSku ?? null) as string | null,
      quantity: Number(u.quantity) || 1,
      price: Number(u.price) || 0,
      type: String(u.type || "presale"),
    })),
  };
}

export default function ConfirmPartialOrderModalNew({
  isOpen,
  onClose,
  onConfirm,
  onStatusChange,
  onPhoneSaved,
  statusLabel,
  partialOrder,
  isConfirming,
}: ConfirmPartialOrderModalProps) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [county, setCounty] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [addressDetails, setAddressDetails] = useState("");
  const [selectedOffer, setSelectedOffer] = useState<OfferCode>("offer_1");
  const [noteLine1, setNoteLine1] = useState("");
  const [noteLine2, setNoteLine2] = useState("");
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [isPhoneEditable, setIsPhoneEditable] = useState(false);
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [phoneSaveError, setPhoneSaveError] = useState<string | null>(null);
  const [phoneSaved, setPhoneSaved] = useState(false); // the duplicate check ran on a number the agent just saved
  const [variationProductId, setVariationProductId] = useState("");
  // What the customer asked for can be corrected on the phone: quantity, price, shipping and extra products
  const [quantity, setQuantity] = useState(1);
  const [productTotal, setProductTotal] = useState(0);
  const [shippingCost, setShippingCost] = useState(0);
  const [upsells, setUpsells] = useState<UpsellRow[]>([]);
  const [availableProducts, setAvailableProducts] = useState<ProductOption[]>([]);
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const addProductRef = useRef<HTMLDivElement>(null);
  const [duplicateInfo, setDuplicateInfo] = useState<{
    hasOrders: boolean;
    ordersCount: number;
    duplicateCheckDays: number;
  } | null>(null);
  const [errors, setErrors] = useState<{
    fullName?: string;
    phone?: string;
    county?: string;
    city?: string;
    address?: string;
    variation?: string;
  }>({});

  const MAX_NOTE_CHARS = 30;

  function validatePhone(phoneValue: string): string | undefined {
    const phoneDigits = phoneValue.replace(/\D/g, "");
    if (!phoneDigits) {
      return "Numărul de telefon este obligatoriu";
    } else if (phoneDigits.length !== 10) {
      return "Numărul de telefon trebuie să aibă 10 cifre";
    } else if (!phoneDigits.startsWith("07")) {
      return "Numărul de telefon trebuie să înceapă cu 07";
    }
    return undefined;
  }

  // Products for "add product" (loaded once per opening)
  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/products/active")
      .then((res) => res.json())
      .then((data) => setAvailableProducts(data.products || []))
      .catch(() => setAvailableProducts([]));
  }, [isOpen]);

  useEffect(() => {
    if (!isAddProductOpen) return;
    function handleClick(e: MouseEvent) {
      if (addProductRef.current && !addProductRef.current.contains(e.target as Node)) {
        setIsAddProductOpen(false);
        setProductSearch("");
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [isAddProductOpen]);

  // Populate form with partial order data
  useEffect(() => {
    if (partialOrder && isOpen) {
      const phoneValue = partialOrder.phone || "";
      setFullName(partialOrder.fullName || "");
      setPhone(phoneValue);
      setCounty(partialOrder.county || "");
      setCity(partialOrder.city || "");
      setAddress(partialOrder.address || "");
      setSelectedOffer(partialOrder.offerCode || "offer_1");
      const initial = initialLines(partialOrder);
      setQuantity(initial.quantity);
      setProductTotal(initial.productTotal);
      setShippingCost(initial.shippingCost);
      setUpsells(initial.upsells);
      setIsAddProductOpen(false);
      setProductSearch("");
      setNoteLine1("");
      setNoteLine2("");
      setVariationProductId("");
      // Each partial opens with the phone locked and without the previous one's duplicate result
      setIsPhoneEditable(false);
      setPhoneSaved(false);
      setPhoneSaveError(null);
      setDuplicateInfo(null);

      // Validate phone immediately when modal opens
      const phoneError = validatePhone(phoneValue);
      setErrors({
        phone: phoneError,
      });

      // Check for duplicate orders and partials
      if (partialOrder.id) {
        fetchDuplicateInfo(partialOrder.id);
      }
    }
  }, [partialOrder, isOpen]);

  async function fetchDuplicateInfo(partialId: string, phoneToCheck?: string) {
    try {
      const query = phoneToCheck ? `?phone=${encodeURIComponent(phoneToCheck)}` : "";
      const response = await fetch(`/api/partial-orders/${partialId}/check-duplicates${query}`);
      if (response.ok) {
        const data = await response.json();
        setDuplicateInfo(data);
      }
    } catch (error) {
      console.error("Error checking duplicates:", error);
    }
  }

  // Save the corrected phone number on the partial order, then check duplicates on the new number
  async function handleSavePhone() {
    const phoneError = validatePhone(phone);
    if (phoneError) {
      setErrors((prev) => ({ ...prev, phone: phoneError }));
      return;
    }
    if (!partialOrder?.id) return;
    const digits = phone.replace(/\D/g, "");
    setPhoneSaveError(null);
    setIsSavingPhone(true);
    try {
      const response = await fetch(`/api/partial-orders/${partialOrder.id}/phone`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: digits }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Failed to save phone number");
      }
      setPhone(digits);
      setIsPhoneEditable(false);
      setDuplicateInfo(null);
      await fetchDuplicateInfo(partialOrder.id, digits);
      setPhoneSaved(true);
      onPhoneSaved?.();
    } catch (error) {
      setPhoneSaveError(error instanceof Error ? error.message : "Failed to save phone number");
    } finally {
      setIsSavingPhone(false);
    }
  }

  // A product with variations ships the chosen variation. The customer's choice counts when it covers the whole quantity;
  // otherwise the agent picks one while on the phone (the offer and quantity stay as the customer chose them)
  const variationOptions = partialOrder?.variationOptions ?? [];
  const customerVariations = partialOrder?.selectedVariations ?? [];
  const customerVariationsTotal = customerVariations.reduce((sum, v) => sum + (Number(v.quantity) || 0), 0);
  const customerChoiceValid = customerVariations.length > 0 && customerVariationsTotal === quantity;
  const needsVariationChoice = variationOptions.length > 0 && !customerChoiceValid;

  const initial = partialOrder ? initialLines(partialOrder) : null;
  const upsellsTotal = upsells.reduce((sum, u) => sum + u.price * u.quantity, 0);
  const orderTotal = productTotal + upsellsTotal + shippingCost;
  const hasEdits =
    !!initial &&
    (quantity !== initial.quantity ||
      productTotal !== initial.productTotal ||
      shippingCost !== initial.shippingCost ||
      normalizeUpsells(upsells) !== normalizeUpsells(initial.upsells));
  const matchingOffer = partialOrder?.offers?.find((o) => o.quantity === quantity && o.price === productTotal);

  function pickOffer(offer: { code: OfferCode; quantity: number; price: number }) {
    setQuantity(offer.quantity);
    setProductTotal(offer.price);
    setSelectedOffer(offer.code);
    setVariationProductId("");
    setErrors((prev) => ({ ...prev, variation: undefined }));
  }

  function changeQuantity(value: number) {
    const next = Math.min(99, Math.max(1, Math.floor(value) || 1));
    setQuantity(next);
    setVariationProductId("");
    setErrors((prev) => ({ ...prev, variation: undefined }));
    // A quantity that is one of the page's offers takes that offer's price; otherwise the agent sets the price
    const offer = partialOrder?.offers?.find((o) => o.quantity === next);
    if (offer) {
      setProductTotal(offer.price);
      setSelectedOffer(offer.code);
    }
  }

  function addProduct(product: ProductOption) {
    setUpsells((prev) => [
      ...prev,
      { upsellId: product.id, title: product.name, productName: product.name, productSku: product.sku, quantity: 1, price: 0, type: "presale" },
    ]);
    setIsAddProductOpen(false);
    setProductSearch("");
  }

  const filteredProducts = availableProducts.filter((p) => {
    const q = productSearch.toLowerCase();
    return p.name.toLowerCase().includes(q) || (p.sku && p.sku.toLowerCase().includes(q));
  });

  function validateForm(): boolean {
    const newErrors: typeof errors = {};

    if (!fullName.trim()) {
      newErrors.fullName = "Numele este obligatoriu";
    }

    const phoneError = validatePhone(phone);
    if (phoneError) {
      newErrors.phone = phoneError;
    }

    if (!county.trim()) {
      newErrors.county = "Județul este obligatoriu";
    }

    if (!city.trim()) {
      newErrors.city = "Orașul este obligatoriu";
    }

    if (!address.trim()) {
      newErrors.address = "Adresa este obligatorie";
    }

    if (needsVariationChoice && !variationProductId) {
      newErrors.variation = "Alege variația produsului";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handlePhoneChange(value: string) {
    setPhone(value);
    // Real-time validation
    const phoneError = validatePhone(value);
    setErrors(prev => ({
      ...prev,
      phone: phoneError,
    }));
  }

  async function handleStatus(status: PartialOrderStatus) {
    setIsChangingStatus(true);
    try {
      await onStatusChange(status);
    } finally {
      setIsChangingStatus(false);
    }
  }

  function handleSubmit() {
    if (!validateForm()) {
      return;
    }

    const note = [noteLine1.trim(), noteLine2.trim()]
      .filter((l) => l.length > 0)
      .join("\n");

    onConfirm({
      fullName: fullName.trim(),
      phone: phone.replace(/\D/g, ""), // Send only digits
      county: county.trim(),
      city: city.trim(),
      address: address.trim(),
      addressDetails: addressDetails.trim() || undefined,
      selectedOffer,
      orderNote: note || undefined,
      variationProductId: needsVariationChoice ? variationProductId : undefined,
      overrides: hasEdits ? { productQuantity: quantity, productTotal, shippingCost, upsells } : undefined,
    });
  }

  if (!isOpen) return null;

  const detailsTooLong = addressDetails.length > 30;
  const busy = isConfirming || isChangingStatus;
  const sectionTitle = (icon: React.ReactNode, text: string) => (
    <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-ui-t1"><span className="text-ui-t3" aria-hidden="true">{icon}</span>{text}</h3>
  );

  return (
    <UiModal
      size="2xl"
      title="Confirmă parțiala"
      icon={<ShoppingBag className="h-5 w-5" />}
      iconTone="accent"
      subtitle={
        <>
          {partialOrder?.partialNumber != null && <span className="font-semibold text-ui-t1">#{partialOrder.partialNumber}</span>}
          {statusLabel && <UiBadge tone="blue" dot>{statusLabel}</UiBadge>}
        </>
      }
      onClose={onClose}
      busy={busy}
      footer={
        <div className="flex w-full flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-ui-t3">Rezultatul apelului</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {STATUS_ACTIONS.map((action) => (
                  <button
                    key={action.status}
                    type="button"
                    onClick={() => handleStatus(action.status)}
                    disabled={busy}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors hover:brightness-95 disabled:opacity-50 ${action.className}`}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
              {statusLabel && <p className="text-xs text-ui-t3">Status curent: {statusLabel}</p>}
            </div>
            <div className="flex gap-2">
              <UiButton size="lg" className="sm:!h-9" onClick={onClose} disabled={busy}>Închide</UiButton>
              <UiButton size="lg" className="sm:!h-9" variant="success" onClick={handleSubmit} loading={isConfirming} disabled={isChangingStatus || detailsTooLong}>
                {!isConfirming && <Check className="h-4 w-4" aria-hidden="true" />}
                {isConfirming ? "Se confirmă..." : "Confirmă comanda"}
              </UiButton>
            </div>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Left: customer, address, note */}
        <div className="space-y-4">
          <div>
            {sectionTitle(<User className="h-4 w-4" />, "Date client")}
            <div className="space-y-3">
              <UiField label="Nume complet" error={errors.fullName}>
                <UiInput type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} invalid={!!errors.fullName} placeholder="Nume complet" />
              </UiField>
              <div>
                <div className="mb-[5px] flex items-center gap-2">
                  <label htmlFor="partial-phone" className="text-[12.5px] font-semibold text-ui-t2">Telefon</label>
                  {isPhoneEditable ? (
                    <button type="button" onClick={handleSavePhone} disabled={isSavingPhone} className="inline-flex items-center gap-1 text-xs font-semibold text-ui-green-fg hover:underline disabled:opacity-50" title="Salvează numărul și verifică comenzile duplicate">
                      <Save className="h-3 w-3" aria-hidden="true" />{isSavingPhone ? "Se salvează..." : "Salvează"}
                    </button>
                  ) : (
                    <button type="button" onClick={() => setIsPhoneEditable(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-ui-accent-fg hover:underline" title="Editează numărul de telefon">
                      <Pencil className="h-3 w-3" aria-hidden="true" />Editează
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
                  <UiInput id="partial-phone" type="tel" value={phone} onChange={(e) => handlePhoneChange(e.target.value)} disabled={!isPhoneEditable} invalid={!!errors.phone} className="pl-9 pr-9" placeholder="0700000000" />
                  {phone && (
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center" aria-hidden="true">
                      {errors.phone ? <CircleX className="h-4 w-4 text-ui-red-fg" /> : <CircleCheck className="h-4 w-4 text-ui-green-fg" />}
                    </span>
                  )}
                </div>
                {errors.phone && <p className="mt-[5px] text-xs text-ui-red-fg">{errors.phone}</p>}
                {phoneSaveError && <p className="mt-[5px] text-xs text-ui-red-fg">{phoneSaveError}</p>}
              </div>
            </div>
          </div>

          {duplicateInfo && duplicateInfo.hasOrders && (
            <UiBanner tone="error">
              <div className="flex items-start gap-2">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Clientul are deja {duplicateInfo.ordersCount} comenzi în ultimele {duplicateInfo.duplicateCheckDays} zile!</p>
                  <button type="button" onClick={() => window.open(`/admin/customers?phone=${phone}`, "_blank")} className="mt-1 text-xs underline">
                    Vezi comenzile clientului →
                  </button>
                </div>
              </div>
            </UiBanner>
          )}
          {phoneSaved && duplicateInfo && !duplicateInfo.hasOrders && (
            <UiBanner tone="success">Numărul a fost salvat. Nu există comenzi de la acest număr în ultimele {duplicateInfo.duplicateCheckDays} zile.</UiBanner>
          )}

          <div>
            {sectionTitle(<MapPin className="h-4 w-4" />, "Adresă de livrare")}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <UiField label="Județ" error={errors.county}>
                  <UiInput type="text" value={county} onChange={(e) => setCounty(e.target.value)} invalid={!!errors.county} placeholder="Județ" />
                </UiField>
                <UiField label="Localitate" error={errors.city}>
                  <UiInput type="text" value={city} onChange={(e) => setCity(e.target.value)} invalid={!!errors.city} placeholder="Oraș" />
                </UiField>
              </div>
              <UiField label="Strada" error={errors.address}>
                <UiInput type="text" value={address} onChange={(e) => setAddress(e.target.value)} invalid={!!errors.address} placeholder="Strada și număr" />
              </UiField>
              <UiField label={`Detalii adresă (${addressDetails.length}/30)`} error={detailsTooLong ? `Max 30 caractere (depășește cu ${addressDetails.length - 30})` : undefined}>
                <UiInput type="text" value={addressDetails} onChange={(e) => setAddressDetails(e.target.value)} invalid={detailsTooLong} placeholder="Bloc, scară, apartament, indicații..." />
              </UiField>
            </div>
          </div>

          <div>
            {sectionTitle(<NotebookPen className="h-4 w-4" />, "Notă comandă")}
            <div className="grid grid-cols-2 gap-3">
              <UiField label={`Linia 1 (${noteLine1.length}/${MAX_NOTE_CHARS})`}>
                <UiInput type="text" value={noteLine1} onChange={(e) => setNoteLine1(e.target.value.slice(0, MAX_NOTE_CHARS))} maxLength={MAX_NOTE_CHARS} placeholder="Notă linia 1..." />
              </UiField>
              <UiField label={`Linia 2 (${noteLine2.length}/${MAX_NOTE_CHARS})`}>
                <UiInput type="text" value={noteLine2} onChange={(e) => setNoteLine2(e.target.value.slice(0, MAX_NOTE_CHARS))} maxLength={MAX_NOTE_CHARS} placeholder="Notă linia 2..." />
              </UiField>
            </div>
          </div>
        </div>

        {/* Right: products and total */}
        <div className="space-y-3">
          {sectionTitle(<ShoppingBag className="h-4 w-4" />, "Produse")}
          <div className="rounded-xl bg-ui-raised p-3">
            <div className="text-sm font-semibold text-ui-t1">{partialOrder?.productName || "—"}</div>
            {partialOrder?.productSku && <div className="mt-0.5 text-xs text-ui-orange-fg">SKU: {partialOrder.productSku}</div>}

            {partialOrder?.offers && partialOrder.offers.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {partialOrder.offers.map((offer) => (
                  <button
                    key={offer.code}
                    type="button"
                    onClick={() => pickOffer(offer)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      matchingOffer?.code === offer.code ? "border-ui-green-fg bg-ui-green-bg text-ui-green-fg" : "border-ui-line2 bg-ui-surface text-ui-t2 hover:border-ui-t3"
                    }`}
                  >
                    {offer.quantity} buc · {money(offer.price)}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <UiField label="Cantitate">
                <UiInput type="number" min={1} max={99} step={1} value={quantity} onChange={(e) => changeQuantity(parseInt(e.target.value))} />
              </UiField>
              <UiField label="Preț total produs (RON)">
                <UiInput type="number" min={0} step={0.01} value={productTotal} onChange={(e) => setProductTotal(Math.max(0, parseFloat(e.target.value) || 0))} />
              </UiField>
            </div>
            {!matchingOffer && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-ui-amber-fg"><TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />Cantitatea sau prețul nu corespund unei oferte a paginii. Verifică suma spusă clientului.</p>
            )}

            {variationOptions.length > 0 && customerChoiceValid && (
              <div className="mt-2 space-y-0.5">
                {customerVariations.map((v, idx) => (
                  <div key={idx} className="text-xs text-ui-blue-fg">
                    Variație: {v.name} <span className="text-ui-t3">· {v.sku} × {v.quantity}</span>
                  </div>
                ))}
              </div>
            )}
            {needsVariationChoice && (
              <div className="mt-2.5">
                <p className="mb-1.5 text-xs text-ui-amber-fg">Variație neselectată. Întreab-o pe client și alege-o aici; cantitatea este {quantity} buc.</p>
                <UiSelect
                  aria-label="Variație"
                  value={variationProductId}
                  onChange={(e) => {
                    setVariationProductId(e.target.value);
                    setErrors((prev) => ({ ...prev, variation: undefined }));
                  }}
                  className={errors.variation ? "!border-ui-red-fg" : ""}
                >
                  <option value="">Alege variația…</option>
                  {variationOptions.map((o) => (
                    <option key={o.productId} value={o.productId} disabled={!o.inStock}>
                      {o.name} ({o.sku}){o.inStock ? "" : " — fără stoc"}
                    </option>
                  ))}
                </UiSelect>
                {errors.variation && <p className="mt-1 text-xs text-ui-red-fg">{errors.variation}</p>}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="px-1 text-xs font-semibold uppercase tracking-wider text-ui-t3">Produse adiționale {upsells.length > 0 && `(${upsells.length})`}</div>
            {upsells.map((upsell, index) => (
              <div key={index} className="rounded-xl bg-ui-raised p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 truncate text-sm font-semibold text-ui-t1">{upsell.title}</div>
                  <button type="button" onClick={() => setUpsells((prev) => prev.filter((_, i) => i !== index))} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ui-red-fg hover:underline">
                    <X className="h-3 w-3" aria-hidden="true" />Șterge
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  <UiField label="Cantitate">
                    <UiInput
                      type="number"
                      min={1}
                      max={99}
                      step={1}
                      value={upsell.quantity}
                      onChange={(e) => {
                        const value = Math.min(99, Math.max(1, parseInt(e.target.value) || 1));
                        setUpsells((prev) => prev.map((u, i) => (i === index ? { ...u, quantity: value } : u)));
                      }}
                      className="!h-9 !text-[13px]"
                    />
                  </UiField>
                  <UiField label="Preț / buc (RON)">
                    <UiInput
                      type="number"
                      min={0}
                      step={0.01}
                      value={upsell.price}
                      onChange={(e) => {
                        const value = Math.max(0, parseFloat(e.target.value) || 0);
                        setUpsells((prev) => prev.map((u, i) => (i === index ? { ...u, price: value } : u)));
                      }}
                      className="!h-9 !text-[13px]"
                    />
                  </UiField>
                </div>
              </div>
            ))}

            <div className="relative" ref={addProductRef}>
              <button
                type="button"
                onClick={() => setIsAddProductOpen((open) => !open)}
                className="w-full rounded-xl border border-dashed border-ui-line2 px-3 py-2.5 text-left text-xs font-semibold text-ui-accent-fg transition-colors hover:bg-ui-raised"
              >
                + Adaugă produs
              </button>
              {isAddProductOpen && (
                <div className="absolute z-20 mt-1 w-full rounded-xl border border-ui-line bg-ui-surface shadow-ui">
                  <div className="border-b border-ui-line p-2">
                    <UiInput type="text" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Caută produs sau SKU..." autoFocus className="!h-9 !text-xs" />
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {filteredProducts.length === 0 ? (
                      <div className="px-3 py-3 text-center text-xs text-ui-t3">Niciun produs găsit</div>
                    ) : (
                      filteredProducts.map((product) => (
                        <button key={product.id} type="button" onClick={() => addProduct(product)} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised">
                          {product.name}
                          {product.sku && <span className="ml-1.5 text-ui-t3">{product.sku}</span>}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2 rounded-xl bg-ui-raised p-3">
            <div className="flex justify-between text-xs"><span className="text-ui-t3">Subtotal produs</span><span className="font-semibold tabular-nums text-ui-t1">{money(productTotal)}</span></div>
            {upsells.length > 0 && (
              <div className="flex justify-between text-xs"><span className="text-ui-t3">Produse adiționale</span><span className="font-semibold tabular-nums text-ui-t1">{money(upsellsTotal)}</span></div>
            )}
            <div className="flex items-center justify-between gap-2 text-xs">
              <label htmlFor="partial-shipping" className="text-ui-t3">Livrare</label>
              <UiInput id="partial-shipping" type="number" min={0} step={0.01} value={shippingCost} onChange={(e) => setShippingCost(Math.max(0, parseFloat(e.target.value) || 0))} className="!h-8 w-28 !text-right !text-xs" />
            </div>
            <div className="flex justify-between border-t border-ui-line pt-2">
              <span className="text-sm font-bold text-ui-t1">Total</span>
              <span className="text-base font-bold tabular-nums text-ui-green-fg">{money(orderTotal)}</span>
            </div>
            {hasEdits && <p className="text-xs text-ui-amber-fg">Comanda se creează cu valorile modificate de tine.</p>}
          </div>
        </div>
      </div>
    </UiModal>
  );
}
