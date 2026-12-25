"use client";

import { nameHasDigits } from "@/lib/clean-name";
import { useState, useEffect, useId } from "react";
import type { Order } from "@/lib/types";
import { ScoreBanner } from "../CustomerScoreBadge";
import { Check, CircleAlert, CircleCheck, CircleX, FileText, MapPin, PackageSearch, TriangleAlert, User } from "lucide-react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiModal from "@/components/ui-new/Modal";
import OrderChip from "./OrderChip";
interface PostalCodeResult {
  postal_code: string;
  county: string;
  city: string;
  street_type: string;
  street_name: string;
  number: string;
  sector?: string;
  full_address: string;
  confidence: number;
  scores: {
    county: number;
    city: number;
    street: number;
  };
}
import { sanitizeStreet } from "@/lib/sanitizeStreet";

interface DuplicateInfo {
  count: number;
  days: number;
}

interface ConfirmOrderModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (updatedOrder: Partial<Order> & { streetNumber?: string }) => Promise<void>;
  onNoteSaved?: () => void;
  readOnly?: boolean;
  duplicateInfo?: DuplicateInfo | null;
}

export default function ConfirmOrderModalNew({
  order,
  isOpen,
  onClose,
  onConfirm,
  onNoteSaved,
  readOnly = false,
  duplicateInfo,
}: ConfirmOrderModalProps) {
  const [customerOrderCount, setCustomerOrderCount] = useState<number | null>(null);
  const [loyalDelivered, setLoyalDelivered] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    county: "",
    city: "",
    address: "",
    addressDetails: "",
    postalCode: "",
    scheduledDate: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [postalCodes, setPostalCodes] = useState<PostalCodeResult[]>([]);
  const [isLoadingPostalCodes, setIsLoadingPostalCodes] = useState(false);
  const [postalCodeError, setPostalCodeError] = useState<string | null>(null);
  // Post code suggested by Helpship for the address as sent to it (an extra option under our own suggestions)
  const [hsPostcode, setHsPostcode] = useState<{ suggestions: { code: string; locality: string; province: string; street: string | null }[]; isConfident: boolean; searchedAddress?: { address: string; city: string; county: string } } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [noteLine1, setNoteLine1] = useState("");
  const [noteLine2, setNoteLine2] = useState("");
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const formId = useId();

  // Funcție pentru căutarea codurilor poștale
  async function searchPostalCodes(street?: string, city?: string, county?: string) {
    const searchStreet = street || formData.address;
    const searchCity = city || formData.city;
    const searchCounty = county || formData.county;

    if (!searchCity || !searchCounty) {
      setPostalCodeError("Completează orașul și județul pentru a căuta coduri poștale");
      return;
    }

    setIsLoadingPostalCodes(true);
    setPostalCodeError(null);

    try {
      const response = await fetch('/api/postal-code-search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          county: searchCounty,
          city: searchCity,
          street: searchStreet || '',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to search postal codes");
      }

      const data = await response.json();
      setPostalCodes(data.results || []);

      if (data.results && data.results.length === 0) {
        setPostalCodeError("Nu s-au găsit coduri poștale pentru această adresă");
      }
    } catch (error) {
      console.error("Error searching postal codes:", error);
      setPostalCodeError(
        error instanceof Error ? error.message : "Eroare la căutarea codurilor poștale"
      );
      setPostalCodes([]);
    } finally {
      setIsLoadingPostalCodes(false);
    }
  }

  // Funcție pentru a elimina diacriticele din text
  function removeDiacritics(text: string): string {
    if (!text) return '';
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ş/g, 's')
      .replace(/ș/g, 's')
      .replace(/ţ/g, 't')
      .replace(/ț/g, 't')
      .replace(/ă/g, 'a')
      .replace(/â/g, 'a')
      .replace(/î/g, 'i')
      .replace(/Ş/g, 'S')
      .replace(/Ș/g, 'S')
      .replace(/Ţ/g, 'T')
      .replace(/Ț/g, 'T')
      .replace(/Ă/g, 'A')
      .replace(/Â/g, 'A')
      .replace(/Î/g, 'I');
  }

  // Funcție pentru selectarea unui cod poștal
  // Populează automat și județul și localitatea (fără diacritice)
  function selectPostalCode(result: PostalCodeResult) {
    setFormData((prev) => ({
      ...prev,
      postalCode: result.postal_code,
      county: removeDiacritics(result.county),
      city: removeDiacritics(result.city),
    }));
  }

  // Populează formularul când se deschide modalul (instant din DB, fără fetch Helpship)
  useEffect(() => {
    let cancelled = false;
    if (order && isOpen) {
      // Initialize note from existing order note
      const existingNote = order.orderNote || "";
      const noteLines = existingNote.split("\n");
      setNoteLine1(noteLines[0] || "");
      setNoteLine2(noteLines[1] || "");
      setNoteSaved(false);
      setIsSavingNote(false);

      // Populare instant din datele din DB
      const initialData = {
        fullName: order.fullName || "",
        phone: order.phone || "",
        county: order.county || "",
        city: order.city || "",
        address: order.address || "",
        addressDetails: order.addressDetails || "",
        postalCode: order.postalCode || "",
        scheduledDate: "",
      };
      setFormData(initialData);
      setPostalCodes([]);
      setPostalCodeError(null);
      setHsPostcode(null);
      setSubmitError(null);
      setCustomerOrderCount(null);
      setLoyalDelivered(null);

      if (initialData.address && initialData.city && initialData.county) {
        searchPostalCodes(initialData.address, initialData.city, initialData.county);
      }

      // Helpship's own suggestion (non-blocking; the modal works without it)
      if (order.id) {
        fetch(`/api/orders/${order.id}/helpship-postcode`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (!cancelled && data?.suggestions?.length) setHsPostcode({ suggestions: data.suggestions, isConfident: data.isConfident === true, searchedAddress: data.searchedAddress });
          })
          .catch(() => {/* non-critical */});
      }

      // Fetch customer order count (non-blocking)
      if (order.customerId) {
        fetch(`/api/customers/${order.customerId}`)
          .then(res => res.ok ? res.json() : null)
          .then(data => {
            if (data?.customer?.totalOrders != null) {
              setCustomerOrderCount(data.customer.totalOrders);
            }
            if (data?.customer?.isLoyal) {
              setLoyalDelivered(data.customer.deliveredCount ?? 0);
            }
          })
          .catch(() => {/* non-critical */});
      }
    }
    return () => {
      cancelled = true;
    };
  }, [order, isOpen]);

  if (!isOpen || !order) return null;

  // Format order number for title
  function formatOrderNumber(orderNumber?: number, orderSeries?: string, orderId?: string) {
    if (orderNumber && orderSeries) {
      const series = orderSeries.endsWith('-') ? orderSeries : `${orderSeries}-`;
      return `${series}${String(orderNumber).padStart(5, "0")}`;
    }
    if (orderNumber) {
      return `VLR-${String(orderNumber).padStart(5, "0")}`;
    }
    return orderId ? orderId.substring(0, 8) : "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // Trimite datele actualizate la onConfirm
      const updatedOrder: Partial<Order> & { addressDetails?: string } = {
        fullName: formData.fullName,
        phone: formData.phone,
        county: formData.county,
        city: formData.city,
        address: formData.address,
        addressDetails: formData.addressDetails,
        postalCode: formData.postalCode,
        scheduledDate: formData.scheduledDate || undefined,
      };

      await onConfirm(updatedOrder);
      onClose();
    } catch (error) {
      console.error("Error confirming order", error);
      const errorMessage = error instanceof Error ? error.message : "Eroare la confirmarea comenzii";
      
      // Verificăm dacă eroarea este despre status
      if (errorMessage.includes("nu mai poate fi modificată") || errorMessage.includes("cannot be modified")) {
        setSubmitError("Comanda nu mai poate fi modificată. Statusul comenzii în Helpship nu permite modificări.");
      } else {
        setSubmitError(errorMessage);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  type UpsellLine = { type?: string; title?: string; name?: string; price?: number; quantity?: number };
  const upsells = (Array.isArray(order.upsells) ? order.upsells : []) as unknown as UpsellLine[];
  const upsellsTotal = upsells.reduce((sum, u) => sum + (u.price || 0) * (u.quantity || 1), 0);
  const productSubtotal = order.subtotal || 0;
  const shipping = order.shippingCost || 0;
  const presale = upsells.filter((u) => u.type === "presale");
  const postsale = upsells.filter((u) => u.type === "postsale");
  const phoneValid = formData.phone.length === 10 && formData.phone.startsWith("07");
  const detailsTooLong = formData.addressDetails.length > 35;
  const readOnlyCls = readOnly ? "opacity-60 cursor-default" : "";

  const NOTE_PRESETS: { label: string; tone: UiTone }[] = [
    { label: "OK", tone: "green" },
    { label: "TRY 1", tone: "amber" },
    { label: "TRY 2", tone: "orange" },
    { label: "TRY 3", tone: "red" },
    { label: "ANULEAZA", tone: "red" },
    { label: "NR. GRESIT", tone: "red" },
    { label: "DUPLICAT", tone: "purple" },
  ];

  const toneChip: Record<UiTone, string> = {
    green: "bg-ui-green-bg text-ui-green-fg", amber: "bg-ui-amber-bg text-ui-amber-fg", orange: "bg-ui-orange-bg text-ui-orange-fg",
    red: "bg-ui-red-bg text-ui-red-fg", purple: "bg-ui-purple-bg text-ui-purple-fg", blue: "bg-ui-blue-bg text-ui-blue-fg",
    cyan: "bg-ui-cyan-bg text-ui-cyan-fg", gray: "bg-ui-gray-bg text-ui-gray-fg", accent: "bg-ui-accent-bg text-ui-accent-fg",
  };

  const sectionTitle = (icon: React.ReactNode, text: React.ReactNode) => (
    <div className="mb-2 flex items-center gap-2 text-sm font-bold text-ui-t1">
      <span className="text-ui-t3" aria-hidden="true">{icon}</span>
      {text}
    </div>
  );

  const upsellList = (label: string, labelCls: string, items: UpsellLine[]) =>
    items.length > 0 && (
      <div>
        <p className={`mb-1 text-xs font-semibold ${labelCls}`}>{label}</p>
        <div className="space-y-0.5">
          {items.map((upsell, idx) => (
            <div key={idx} className="flex justify-between text-xs">
              <span className="flex-1 truncate pr-2 text-ui-t2">{upsell.title || upsell.name} x{upsell.quantity || 1}</span>
              <span className="whitespace-nowrap text-ui-t1">{((upsell.price || 0) * (upsell.quantity || 1)).toFixed(2)} RON</span>
            </div>
          ))}
        </div>
      </div>
    );

  return (
    <UiModal
      size="2xl"
      onClose={onClose}
      busy={isSubmitting}
      title={readOnly ? "Detalii comandă" : "Confirmă comanda"}
      icon={<PackageSearch className="h-5 w-5" />}
      iconTone="accent"
      subtitle={<OrderChip label={formatOrderNumber(order.orderNumber, order.orderSeries, order.id)} status={order.status} />}
      footer={
        <>
          <UiButton size="lg" className="sm:!h-9" onClick={onClose}>{readOnly ? "Închide" : "Renunță"}</UiButton>
          {!readOnly && (
            <UiButton
              size="lg"
              className="sm:!h-9"
              type="submit"
              form={formId}
              variant="success"
              loading={isSubmitting}
              disabled={!formData.postalCode.trim() || detailsTooLong}
            >
              {isSubmitting ? "Se salvează..." : "Salvează și trimite"}
            </UiButton>
          )}
        </>
      }
    >
      <div className="space-y-3">
        {(!formData.postalCode.trim() || detailsTooLong) && (
          <UiBanner tone="warning">
            <span className="flex items-start gap-2">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <span className="font-semibold">Probleme:</span>
                {!formData.postalCode.trim() && " Cod poștal lipsă."}
                {detailsTooLong && " Detalii adresă prea lungi (max 30 caractere)."}
              </span>
            </span>
          </UiBanner>
        )}

        {duplicateInfo && duplicateInfo.count > 0 && (
          <UiBanner tone="warning">
            <span className="flex items-center gap-2">
              <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Clientul are alte <span className="font-bold">{duplicateInfo.count}</span> comenzi în ultimele {duplicateInfo.days} zile</span>
            </span>
          </UiBanner>
        )}

        {/* Customer score: shared with other pages, gets the new colors */}
        <div className="classic-skin"><ScoreBanner orderId={order.id} /></div>

        <form id={formId} onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Left column: customer. On wide screens it scrolls on its own, the right column sets the height */}
            <div className="relative md:min-h-[420px]">
            <div className="space-y-3 md:absolute md:inset-0 md:overflow-y-auto md:pr-2">
              {sectionTitle(
                <User className="h-4 w-4" />,
                order.customerId ? (
                  <span>
                    <a
                      href={`/admin/customers/${order.customerId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-ui-accent-fg hover:underline"
                    >
                      {order.fullName || "Client"}
                    </a>
                    {customerOrderCount != null && (
                      <span className="ml-1 font-normal text-ui-t3">
                        ({customerOrderCount} {customerOrderCount === 1 ? "comandă" : "comenzi"})
                      </span>
                    )}
                    {loyalDelivered != null && (
                      <UiBadge tone="green" className="ml-2 align-middle !h-5 !px-2 !text-[10px]">
                        ★ FIDEL · {loyalDelivered} {loyalDelivered === 1 ? "livrată" : "livrate"}
                      </UiBadge>
                    )}
                  </span>
                ) : (
                  "Date client"
                ),
              )}

              <div className="grid grid-cols-2 gap-2">
                <UiField label="Nume complet">
                  <UiInput
                    type="text"
                    value={formData.fullName}
                    readOnly={readOnly}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className={readOnlyCls}
                    placeholder="Nume complet"
                  />
                </UiField>
                <UiField label="Telefon">
                  <div className="relative">
                    <UiInput
                      type="tel"
                      value={formData.phone}
                      readOnly={readOnly}
                      onChange={(e) => {
                        // Accept only digits and max 10 characters
                        const value = e.target.value.replace(/\D/g, "").slice(0, 10);
                        setFormData({ ...formData, phone: value });
                      }}
                      maxLength={10}
                      pattern="07[0-9]{8}"
                      invalid={formData.phone.length > 0 && !phoneValid}
                      className={`pr-9 ${readOnlyCls}`}
                      placeholder="07XXXXXXXX"
                    />
                    {formData.phone.length > 0 && (
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2" aria-hidden="true">
                        {phoneValid ? <CircleCheck className="h-4 w-4 text-ui-green-fg" /> : <CircleX className="h-4 w-4 text-ui-red-fg" />}
                      </span>
                    )}
                  </div>
                </UiField>
              </div>
              {nameHasDigits(formData.fullName, formData.phone) && (
                <p className="flex items-center gap-1.5 text-xs text-ui-amber-fg"><TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" /> Numele conține cifre, verifică-l</p>
              )}

              {/* Scheduling */}
              <div className="border-t border-ui-line pt-3">
                <div className="grid grid-cols-2 items-end gap-2" title="Lasă gol pentru confirmare imediată (maxim 10 zile în față)">
                  <h3 className="pb-2 text-sm font-bold text-ui-t1">Programare</h3>
                  <UiField label="Data programării (opțional)">
                    <UiInput
                      type="date"
                      value={formData.scheduledDate}
                      disabled={readOnly}
                      onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                      min={(() => {
                        const tomorrow = new Date();
                        tomorrow.setDate(tomorrow.getDate() + 1);
                        return tomorrow.toISOString().split("T")[0];
                      })()}
                      max={(() => {
                        const maxDate = new Date();
                        maxDate.setDate(maxDate.getDate() + 10);
                        return maxDate.toISOString().split("T")[0];
                      })()}
                    />
                  </UiField>
                </div>
              </div>

              {/* Order summary */}
              <div className="border-t border-ui-line pt-3">
                {sectionTitle(<FileText className="h-4 w-4" />, "Sumar comandă")}
                <div className="rounded-xl bg-ui-raised p-3">
                  <div className="border-b border-ui-line pb-2">
                    <div className="flex items-start justify-between">
                      <p className="min-w-0 flex-1 truncate text-xs font-medium text-ui-t1">
                        {order.productName || "Produs"} ({order.productSku || "N/A"}) x {order.productQuantity || 1}
                      </p>
                      <p className="ml-2 text-xs font-medium text-ui-t1">{order.subtotal.toFixed(2)} RON</p>
                    </div>
                  </div>

                  {order.selectedVariations && order.selectedVariations.length > 0 && (
                    <div className="space-y-0.5 border-b border-ui-line py-2">
                      <p className="mb-1 text-xs font-semibold text-ui-blue-fg">VARIAȚII</p>
                      {order.selectedVariations.map((v, idx) => (
                        <div key={idx} className="flex justify-between text-xs">
                          <span className="flex-1 truncate pr-2 text-ui-t2">{v.name}</span>
                          <span className="font-mono text-ui-t3">{v.sku} × {v.quantity}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {upsells.length > 0 && (
                    <div className="space-y-1.5 border-b border-ui-line py-2">
                      {upsellList("PRE-SALE", "text-ui-green-fg", presale)}
                      {upsellList("POST-SALE", "text-ui-purple-fg", postsale)}
                    </div>
                  )}

                  <div className="pt-2">
                    <div className="mb-1 flex items-center justify-between font-semibold text-ui-t1">
                      <span className="text-xs">Subtotal + Transport</span>
                      <span className="text-xs">{`${(productSubtotal + upsellsTotal).toFixed(2)} + ${shipping.toFixed(2)} RON`}</span>
                    </div>
                    <div className="flex items-center justify-between font-bold text-ui-t1">
                      <span className="text-sm">TOTAL</span>
                      <span className="text-base">{`${(productSubtotal + shipping + upsellsTotal).toFixed(2)} RON`}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Order note: saved on its own */}
              <div className="border-t border-ui-line pt-3">
                <div className="mb-2 flex items-center gap-3">
                  <h4 className="text-sm font-bold text-ui-t1">Notă comandă</h4>
                  <UiButton
                    size="sm"
                    variant={noteSaved ? "success" : "primary"}
                    disabled={isSavingNote || (!noteLine1.trim() && !noteLine2.trim() && !order.orderNote)}
                    onClick={async () => {
                      if (!order) return;
                      setIsSavingNote(true);
                      setNoteSaved(false);
                      try {
                        const note = [noteLine1.trim().toUpperCase(), noteLine2.trim().toUpperCase()].filter(Boolean).join("\n") || null;
                        const res = await fetch(`/api/orders/${order.id}/note`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ note }),
                        });
                        if (!res.ok) {
                          const data = await res.json();
                          throw new Error(data.error || "Failed to save note");
                        }
                        onNoteSaved?.();
                        onClose();
                      } catch (err) {
                        console.error("Error saving note:", err);
                        setIsSavingNote(false);
                      }
                    }}
                  >
                    {isSavingNote ? "..." : noteSaved ? <><Check className="h-3.5 w-3.5" aria-hidden="true" /> Salvat</> : "Salvează nota"}
                  </UiButton>
                </div>
                <div className="space-y-2">
                  <UiField label={`Linia 1 (${noteLine1.length}/30)`}>
                    <UiInput type="text" value={noteLine1} onChange={(e) => setNoteLine1(e.target.value.slice(0, 30))} maxLength={30} placeholder="Notă linia 1..." />
                  </UiField>
                  <div className="flex flex-wrap gap-1">
                    {NOTE_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setNoteLine1(preset.label)}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors hover:brightness-95 ${toneChip[preset.tone]}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <UiField label={`Linia 2 (${noteLine2.length}/30)`}>
                    <UiInput type="text" value={noteLine2} onChange={(e) => setNoteLine2(e.target.value.slice(0, 30))} maxLength={30} placeholder="Notă linia 2..." />
                  </UiField>
                </div>
              </div>
            </div>
            </div>

            {/* Right column: shipping address */}
            <div className="space-y-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-ui-t1">
                  <MapPin className="h-4 w-4 text-ui-t3" aria-hidden="true" />
                  Adresă de livrare
                </div>
                <UiButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const result = sanitizeStreet(formData.address);
                    setFormData((prev) => ({ ...prev, address: result.street, addressDetails: result.details || prev.addressDetails }));
                  }}
                >
                  Curăță și completează
                </UiButton>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <UiField label="Județ" hint={`Inițial: ${order.county || "-"}`}>
                  <UiInput type="text" value={formData.county} readOnly={readOnly} onChange={(e) => setFormData({ ...formData, county: e.target.value })} className={readOnlyCls} placeholder="Județ" />
                </UiField>
                <UiField label="Localitate" hint={`Inițial: ${order.city || "-"}`}>
                  <UiInput type="text" value={formData.city} readOnly={readOnly} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className={readOnlyCls} placeholder="Localitate" />
                </UiField>
              </div>

              <UiField label={<>Adresă <span className="text-ui-red-fg">*</span></>} hint={`Adresa inițială: ${order.address}`}>
                <UiInput type="text" value={formData.address} readOnly={readOnly} onChange={(e) => setFormData({ ...formData, address: e.target.value })} className={readOnlyCls} placeholder="Strada și numărul" />
              </UiField>

              <UiField
                label={`Detalii adresă (${formData.addressDetails.length}/35)`}
                error={detailsTooLong ? `Max 30 caractere (depășește cu ${formData.addressDetails.length - 30})` : undefined}
              >
                <UiInput
                  type="text"
                  value={formData.addressDetails}
                  readOnly={readOnly}
                  onChange={(e) => setFormData({ ...formData, addressDetails: e.target.value })}
                  invalid={detailsTooLong}
                  className={readOnlyCls}
                  placeholder="Bloc, scară, apartament, indicații..."
                />
              </UiField>

              <div>
                <UiField label={<>Cod poștal <span className="text-ui-red-fg">*</span></>}>
                  <UiInput
                    type="text"
                    value={formData.postalCode}
                    readOnly={readOnly}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setFormData({ ...formData, postalCode: value });
                    }}
                    maxLength={6}
                    invalid={!formData.postalCode.trim()}
                    className={readOnlyCls}
                    placeholder="Introdu sau selectează din sugestii"
                  />
                </UiField>

                {/* Recommended postal codes */}
                <div className="mt-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-semibold text-ui-t2">Coduri poștale recomandate:</span>
                    <button
                      type="button"
                      onClick={() => searchPostalCodes()}
                      disabled={isLoadingPostalCodes}
                      className="text-xs font-medium text-ui-accent-fg hover:underline disabled:opacity-50"
                    >
                      {isLoadingPostalCodes ? "Se încarcă..." : "Reîncarcă"}
                    </button>
                  </div>

                  {isLoadingPostalCodes && <p className="text-xs text-ui-t3">Căutare coduri poștale...</p>}
                  {postalCodeError && <p className="text-xs text-ui-red-fg">{postalCodeError}</p>}

                  {!isLoadingPostalCodes && postalCodes.length > 0 && (
                    <div className="max-h-48 space-y-1.5 overflow-y-auto">
                      {postalCodes.map((result, index) => {
                        const confidencePercent = (result.confidence * 100).toFixed(0);
                        const confidenceColor = result.confidence >= 0.9 ? "text-ui-green-fg" : result.confidence >= 0.7 ? "text-ui-amber-fg" : "text-ui-orange-fg";
                        const icon = result.confidence >= 0.9 ? "✓" : result.confidence >= 0.7 ? "⚠" : "?";
                        const isTopResult = index === 0;
                        const isSelected = formData.postalCode === result.postal_code;
                        return (
                          <div
                            key={`${result.postal_code}-${index}`}
                            className={`cursor-pointer rounded-lg border p-2 transition-colors ${
                              isSelected
                                ? "border-ui-green-fg bg-ui-green-bg"
                                : isTopResult
                                ? "border-ui-blue-fg/50 bg-ui-blue-bg hover:border-ui-blue-fg"
                                : "border-ui-line hover:bg-ui-raised"
                            }`}
                            onClick={() => selectPostalCode(result)}
                          >
                            <div className="flex items-center gap-2">
                              {isTopResult && !isSelected && <UiBadge tone="blue" className="!h-5 !px-1.5 !text-[10px]">TOP</UiBadge>}
                              <span className="text-sm font-bold text-ui-t1">{result.postal_code}</span>
                              <span className="text-xs text-ui-t3">—</span>
                              <span className="flex-1 truncate text-xs text-ui-t2">{result.full_address}</span>
                              <span className={`shrink-0 text-xs font-medium ${confidenceColor}`}>{icon} {confidencePercent}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!isLoadingPostalCodes && postalCodes.length === 0 && !postalCodeError && (
                    <p className="text-xs text-ui-t3">Apasă „Reîncarcă” pentru a căuta coduri poștale</p>
                  )}

                  {/* Suggested by Helpship: one click puts the code in the field */}
                  {hsPostcode && hsPostcode.suggestions.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      <p className="text-xs font-semibold text-ui-purple-fg">
                        Sugerat de Helpship{hsPostcode.isConfident ? "" : " (nesigur, adresă neclară)"}:
                      </p>
                      {hsPostcode.suggestions.slice(0, 3).map((hs) => {
                        const isSelected = formData.postalCode === hs.code;
                        const sameAsOurs = postalCodes.some((r) => r.postal_code === hs.code);
                        return (
                          <div
                            key={`hs-${hs.code}`}
                            className={`rounded-lg border p-2 transition-colors ${readOnly ? "" : "cursor-pointer"} ${
                              isSelected ? "border-ui-green-fg bg-ui-green-bg" : "border-ui-purple-fg/50 bg-ui-purple-bg hover:border-ui-purple-fg"
                            }`}
                            onClick={() => {
                              // Like picking a code from our own list: the county and the locality of the code are filled in too
                              if (!readOnly) {
                                setFormData((prev) => ({
                                  ...prev,
                                  postalCode: hs.code,
                                  county: hs.province ? removeDiacritics(hs.province) : prev.county,
                                  city: hs.locality ? removeDiacritics(hs.locality) : prev.city,
                                }));
                              }
                            }}
                          >
                            <div className="flex items-center gap-2">
                              <UiBadge tone="purple" className="!h-5 !px-1.5 !text-[10px]">HELPSHIP</UiBadge>
                              <span className="text-sm font-bold text-ui-t1">{hs.code}</span>
                              <span className="text-xs text-ui-t3">—</span>
                              <span className="flex-1 truncate text-xs text-ui-t2">
                                {hs.locality}
                                {hs.street ? ` / ${hs.street}` : ""}
                                {hs.province ? `, ${hs.province}` : ""}
                              </span>
                              {sameAsOurs && <span className="shrink-0 text-xs text-ui-green-fg">✓ la fel ca a noastră</span>}
                            </div>
                          </div>
                        );
                      })}
                      {hsPostcode.searchedAddress && (
                        <p className="text-xs text-ui-t3">
                          Pentru adresa trimisă la Helpship: {[hsPostcode.searchedAddress.address, hsPostcode.searchedAddress.city, hsPostcode.searchedAddress.county].filter(Boolean).join(", ")}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {submitError && (
            <UiBanner tone="error" className="mt-3">
              <p className="font-semibold">Eroare</p>
              <p className="mt-0.5">{submitError}</p>
            </UiBanner>
          )}
        </form>
      </div>
    </UiModal>
  );
}
