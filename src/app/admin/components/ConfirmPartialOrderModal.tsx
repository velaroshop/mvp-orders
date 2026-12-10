"use client";

import { useState, useEffect, useRef } from "react";
import type { PartialOrder, OfferCode, PartialOrderStatus } from "@/lib/types";

const STATUS_ACTIONS: { status: PartialOrderStatus; label: string; className: string }[] = [
  { status: "call_later", label: "Sună mai târziu", className: "text-amber-300 bg-amber-500/10 border-amber-500/40 hover:bg-amber-500/20" },
  { status: "refused", label: "Refuză", className: "text-red-300 bg-red-500/10 border-red-500/40 hover:bg-red-500/20" },
  { status: "unanswered", label: "Fără răspuns", className: "text-orange-300 bg-orange-500/10 border-orange-500/40 hover:bg-orange-500/20" },
  { status: "duplicate", label: "Duplicat", className: "text-violet-300 bg-violet-500/10 border-violet-500/40 hover:bg-violet-500/20" },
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

export interface ConfirmPartialData {
  fullName: string;
  phone: string;
  county: string;
  city: string;
  address: string;
  addressDetails?: string;
  selectedOffer: OfferCode;
  orderNote?: string;
  variationProductId?: string;
  /** Present only when the agent changed the quantity, price, shipping or products on the phone */
  overrides?: {
    productQuantity: number;
    productTotal: number;
    shippingCost: number;
    upsells: UpsellRow[];
  };
}

const money = (n: number) => `${n.toFixed(2)} RON`;
const normalizeUpsells = (rows: UpsellRow[]) =>
  JSON.stringify(rows.map((u) => [u.upsellId ?? null, u.title, u.quantity, u.price, u.productSku ?? null]));

// Starting values of the order lines: what the server would charge for the offer the customer picked
function initialLines(partial: PartialOrder) {
  const offer = partial.offers?.find((o) => o.code === partial.offerCode);
  const rawUpsells = Array.isArray(partial.upsells) ? (partial.upsells as any[]) : [];
  return {
    quantity: offer?.quantity ?? partial.productQuantity ?? 1,
    productTotal: offer?.price ?? partial.subtotal ?? 0,
    shippingCost: partial.landingShippingCost ?? partial.shippingCost ?? 0,
    upsells: rawUpsells.map((u): UpsellRow => ({
      upsellId: u.upsellId ?? u.id ?? null,
      title: u.title || u.productName || "Upsell",
      productName: u.productName,
      productSku: u.productSku ?? null,
      quantity: Number(u.quantity) || 1,
      price: Number(u.price) || 0,
      type: u.type || "presale",
    })),
  };
}

export default function ConfirmPartialOrderModal({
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
      alert(error instanceof Error ? error.message : "Failed to save phone number");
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-zinc-900 rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="border-b border-zinc-700 p-3">
          <h2 className="text-base font-bold text-white">Partial Confirm</h2>
        </div>

        {/* Content */}
        <div className="p-4 space-y-3">
          {/* Personal Information */}
          <div>
            <h3 className="text-xs font-medium text-zinc-400 mb-2 flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Personal Information
            </h3>

            <div className="grid grid-cols-2 gap-3">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-0.5">
                  Full Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none">
                    <svg className="w-3.5 h-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={`w-full pl-9 pr-2.5 py-1.5 bg-zinc-800 border ${
                      errors.fullName ? "border-red-500 bg-red-500/5" : "border-zinc-700"
                    } rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500`}
                    placeholder="Nume complet"
                  />
                </div>
                {errors.fullName && (
                  <p className="mt-0.5 text-xs text-red-400">{errors.fullName}</p>
                )}
              </div>

              {/* Phone Number */}
              <div>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <label className="text-xs font-medium text-zinc-300">
                    Phone Number
                  </label>
                  {isPhoneEditable ? (
                    <button
                      type="button"
                      onClick={handleSavePhone}
                      disabled={isSavingPhone}
                      className="text-xs font-medium text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                      title="Save phone number and check for duplicate orders"
                    >
                      {isSavingPhone ? "Saving..." : "💾 Save"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsPhoneEditable(true)}
                      className="text-xs text-blue-400 hover:text-blue-300"
                      title="Edit phone number"
                    >
                      ✏️ Edit
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none">
                    <svg className="w-3.5 h-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                  </div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    disabled={!isPhoneEditable}
                    className={`w-full pl-9 pr-9 py-1.5 bg-zinc-800 border ${
                      errors.phone ? "border-red-500 bg-red-500/5" : "border-zinc-700"
                    } rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed`}
                    placeholder="0700000000"
                  />
                  {phone && (
                    <div className="absolute inset-y-0 right-0 flex items-center pr-2.5 pointer-events-none">
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        errors.phone
                          ? "border-red-500 bg-red-500/10"
                          : "border-emerald-500 bg-emerald-500/10"
                      }`}>
                        {errors.phone ? (
                          <svg className="w-2.5 h-2.5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        ) : (
                          <svg className="w-2.5 h-2.5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {errors.phone && (
                  <p className="mt-0.5 text-xs text-red-400">{errors.phone}</p>
                )}
              </div>
            </div>
          </div>

          {/* Duplicate Warning */}
          {duplicateInfo && duplicateInfo.hasOrders && (
            <div className="flex items-start gap-2 p-2.5 bg-red-500/10 border border-red-500/30 rounded-md">
              <svg className="w-4 h-4 text-red-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div className="flex-1">
                <p className="text-xs font-medium text-red-400">
                  Customer already has {duplicateInfo.ordersCount} order(s) in the last {duplicateInfo.duplicateCheckDays} days!
                </p>
                <button
                  type="button"
                  onClick={() => window.open(`/admin/customers?phone=${phone}`, '_blank')}
                  className="mt-1 text-xs text-red-300 hover:text-red-200 underline"
                >
                  View customer orders →
                </button>
              </div>
            </div>
          )}

          {phoneSaved && duplicateInfo && !duplicateInfo.hasOrders && (
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-md">
              <p className="text-xs font-medium text-emerald-400">
                Phone number saved. No orders from this number in the last {duplicateInfo.duplicateCheckDays} days.
              </p>
            </div>
          )}

          {/* Shipping Address */}
          <div>
            <h3 className="text-xs font-medium text-zinc-400 mb-2 flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Shipping Address
            </h3>

            <div className="grid grid-cols-2 gap-3">
              {/* County */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-0.5">
                  County
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none">
                    <svg className="w-3.5 h-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={county}
                    onChange={(e) => setCounty(e.target.value)}
                    className={`w-full pl-9 pr-2.5 py-1.5 bg-zinc-800 border ${
                      errors.county ? "border-red-500 bg-red-500/5" : "border-zinc-700"
                    } rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500`}
                    placeholder="Judet"
                  />
                </div>
                {errors.county && (
                  <p className="mt-0.5 text-xs text-red-400">{errors.county}</p>
                )}
              </div>

              {/* City */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-0.5">
                  City
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none">
                    <svg className="w-3.5 h-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={`w-full pl-9 pr-2.5 py-1.5 bg-zinc-800 border ${
                      errors.city ? "border-red-500 bg-red-500/5" : "border-zinc-700"
                    } rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500`}
                    placeholder="Oras"
                  />
                </div>
                {errors.city && (
                  <p className="mt-0.5 text-xs text-red-400">{errors.city}</p>
                )}
              </div>
            </div>

            {/* Street */}
            <div className="mt-3">
              <label className="block text-xs font-medium text-zinc-300 mb-0.5">
                Street
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none">
                  <svg className="w-3.5 h-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={`w-full pl-9 pr-2.5 py-1.5 bg-zinc-800 border ${
                    errors.address ? "border-red-500 bg-red-500/5" : "border-zinc-700"
                  } rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500`}
                  placeholder="Strada si numar"
                />
              </div>
              {errors.address && (
                <p className="mt-0.5 text-xs text-red-400">{errors.address}</p>
              )}
            </div>

            {/* Address Details */}
            <div className="mt-3">
              <label className="block text-xs font-medium text-zinc-300 mb-0.5">
                Detalii Adres&#259; ({addressDetails.length}/30)
              </label>
              <input
                type="text"
                value={addressDetails}
                onChange={(e) => setAddressDetails(e.target.value)}
                className={`w-full px-2.5 py-1.5 bg-zinc-800 border rounded-md text-sm text-white focus:outline-none focus:ring-2 ${
                  addressDetails.length > 30
                    ? 'border-red-500 focus:ring-red-500'
                    : 'border-zinc-700 focus:ring-emerald-500'
                }`}
                placeholder="Bloc, scar&#259;, apartament, indica&#539;ii..."
              />
              {addressDetails.length > 30 && (
                <p className="mt-0.5 text-xs text-red-400">
                  Max 30 caractere (dep&#259;&#537;e&#537;te cu {addressDetails.length - 30})
                </p>
              )}
            </div>
          </div>

          {/* Order Note */}
          <div>
            <h3 className="text-xs font-medium text-zinc-400 mb-2 flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Order Note
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-0.5">
                  Linia 1 ({noteLine1.length}/{MAX_NOTE_CHARS})
                </label>
                <input
                  type="text"
                  value={noteLine1}
                  onChange={(e) => setNoteLine1(e.target.value.slice(0, MAX_NOTE_CHARS))}
                  maxLength={MAX_NOTE_CHARS}
                  className="w-full px-2.5 py-1.5 bg-zinc-800 border border-zinc-700 rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 placeholder:text-zinc-500"
                  placeholder="Notă linia 1..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-0.5">
                  Linia 2 ({noteLine2.length}/{MAX_NOTE_CHARS})
                </label>
                <input
                  type="text"
                  value={noteLine2}
                  onChange={(e) => setNoteLine2(e.target.value.slice(0, MAX_NOTE_CHARS))}
                  maxLength={MAX_NOTE_CHARS}
                  className="w-full px-2.5 py-1.5 bg-zinc-800 border border-zinc-700 rounded-md text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 placeholder:text-zinc-500"
                  placeholder="Notă linia 2..."
                />
              </div>
            </div>
          </div>

          {/* Products */}
          <div>
            <h3 className="text-xs font-medium text-zinc-400 mb-2">Products</h3>
            <div className="space-y-2">
              {/* Main Product */}
              <div className="bg-zinc-800 rounded-md p-2.5">
                <div className="text-sm text-white font-medium">{partialOrder?.productName || "—"}</div>
                {partialOrder?.productSku && (
                  <div className="text-orange-400 text-xs mt-0.5">SKU: {partialOrder.productSku}</div>
                )}

                {partialOrder?.offers && partialOrder.offers.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {partialOrder.offers.map((offer) => (
                      <button
                        key={offer.code}
                        type="button"
                        onClick={() => pickOffer(offer)}
                        className={`px-2 py-1 text-xs rounded-md border transition-colors ${
                          matchingOffer?.code === offer.code
                            ? "bg-emerald-600/20 border-emerald-500 text-emerald-300"
                            : "bg-zinc-900 border-zinc-600 text-zinc-300 hover:border-zinc-400"
                        }`}
                      >
                        {offer.quantity} buc · {money(offer.price)}
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-0.5">Cantitate</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      step={1}
                      value={quantity}
                      onChange={(e) => changeQuantity(parseInt(e.target.value))}
                      className="w-full bg-zinc-900 border border-zinc-600 rounded-md px-2 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-0.5">Preț total produs (RON)</label>
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={productTotal}
                      onChange={(e) => setProductTotal(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full bg-zinc-900 border border-zinc-600 rounded-md px-2 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    />
                  </div>
                </div>
                {!matchingOffer && (
                  <div className="mt-1.5 text-xs text-amber-400">
                    Cantitatea sau prețul nu corespund unei oferte a paginii. Verifică suma spusă clientei.
                  </div>
                )}

                {variationOptions.length > 0 && customerChoiceValid && (
                  <div className="mt-1.5 space-y-0.5">
                    {customerVariations.map((v, idx) => (
                      <div key={idx} className="text-xs text-sky-300">
                        Variație: {v.name} <span className="text-zinc-400">· {v.sku} × {v.quantity}</span>
                      </div>
                    ))}
                  </div>
                )}
                {needsVariationChoice && (
                  <div className="mt-2">
                    <div className="text-xs text-amber-400 mb-1">
                      Variație neselectată. Întreab-o pe client și alege-o aici; cantitatea este {quantity} buc.
                    </div>
                    <select
                      value={variationProductId}
                      onChange={(e) => {
                        setVariationProductId(e.target.value);
                        setErrors((prev) => ({ ...prev, variation: undefined }));
                      }}
                      className={`w-full bg-zinc-900 border rounded-md px-2 py-1.5 text-sm text-white ${errors.variation ? "border-red-500" : "border-zinc-600"}`}
                    >
                      <option value="">Alege variația…</option>
                      {variationOptions.map((o) => (
                        <option key={o.productId} value={o.productId} disabled={!o.inStock}>
                          {o.name} ({o.sku}){o.inStock ? "" : " — fără stoc"}
                        </option>
                      ))}
                    </select>
                    {errors.variation && <p className="text-xs text-red-400 mt-1">{errors.variation}</p>}
                  </div>
                )}
              </div>

              {/* Pre-sale Upsells */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-zinc-500 px-1">
                  Produse adiționale {upsells.length > 0 && `(${upsells.length})`}
                </div>
                {upsells.map((upsell, index) => (
                  <div key={index} className="bg-zinc-800 rounded-md p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 text-sm text-white font-medium truncate">{upsell.title}</div>
                      <button
                        type="button"
                        onClick={() => setUpsells((prev) => prev.filter((_, i) => i !== index))}
                        className="shrink-0 text-xs text-red-400 hover:text-red-300"
                      >
                        Șterge
                      </button>
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-zinc-400 mb-0.5">Cantitate</label>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          step={1}
                          value={upsell.quantity}
                          onChange={(e) => {
                            const value = Math.min(99, Math.max(1, parseInt(e.target.value) || 1));
                            setUpsells((prev) => prev.map((u, i) => (i === index ? { ...u, quantity: value } : u)));
                          }}
                          className="w-full bg-zinc-900 border border-zinc-600 rounded-md px-2 py-1 text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-0.5">Preț / buc (RON)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          value={upsell.price}
                          onChange={(e) => {
                            const value = Math.max(0, parseFloat(e.target.value) || 0);
                            setUpsells((prev) => prev.map((u, i) => (i === index ? { ...u, price: value } : u)));
                          }}
                          className="w-full bg-zinc-900 border border-zinc-600 rounded-md px-2 py-1 text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div className="relative" ref={addProductRef}>
                  <button
                    type="button"
                    onClick={() => setIsAddProductOpen((open) => !open)}
                    className="px-2.5 py-1 text-xs font-medium text-zinc-300 bg-zinc-800 border border-zinc-600 rounded-md hover:bg-zinc-700"
                  >
                    + Adaugă produs
                  </button>
                  {isAddProductOpen && (
                    <div className="absolute z-20 mt-1 w-full max-w-sm bg-zinc-900 border border-zinc-600 rounded-md shadow-xl">
                      <input
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Caută produs sau SKU..."
                        autoFocus
                        className="w-full bg-zinc-800 border-b border-zinc-700 px-2.5 py-1.5 text-sm text-white focus:outline-none"
                      />
                      <div className="max-h-48 overflow-y-auto">
                        {filteredProducts.length === 0 ? (
                          <div className="px-2.5 py-2 text-xs text-zinc-400">Niciun produs găsit</div>
                        ) : (
                          filteredProducts.map((product) => (
                            <button
                              key={product.id}
                              type="button"
                              onClick={() => addProduct(product)}
                              className="w-full text-left px-2.5 py-1.5 text-sm text-white hover:bg-zinc-800"
                            >
                              {product.name}
                              {product.sku && <span className="ml-1.5 text-xs text-zinc-400">{product.sku}</span>}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Order Summary */}
              <div className="bg-zinc-800/50 rounded-md p-2.5 mt-2 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-400">Product Subtotal</span>
                  <span className="text-white font-medium">{money(productTotal)}</span>
                </div>

                {upsells.length > 0 && (
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-400">Produse adiționale</span>
                    <span className="text-white font-medium">{money(upsellsTotal)}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="text-zinc-400">Shipping</span>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={shippingCost}
                    onChange={(e) => setShippingCost(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-24 bg-zinc-900 border border-zinc-600 rounded-md px-2 py-1 text-xs text-white text-right focus:outline-none focus:ring-2 focus:ring-yellow-500"
                  />
                </div>

                <div className="pt-1.5 border-t border-zinc-700 flex justify-between">
                  <span className="text-sm text-white font-semibold">Total</span>
                  <span className="text-emerald-400 font-bold text-base">{money(orderTotal)}</span>
                </div>
                {hasEdits && (
                  <div className="text-xs text-amber-400">Comanda se creează cu valorile modificate de tine.</div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer: call outcome on the left, confirm on the right, close alone below */}
        <div className="border-t border-zinc-700 p-3 space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {STATUS_ACTIONS.map((action) => (
                  <button
                    key={action.status}
                    type="button"
                    onClick={() => handleStatus(action.status)}
                    disabled={isConfirming || isChangingStatus}
                    className={`px-2.5 py-1 text-xs font-medium border rounded-md transition-colors disabled:opacity-50 ${action.className}`}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
              {statusLabel && <p className="text-xs text-zinc-400">Status curent: {statusLabel}</p>}
            </div>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isConfirming || isChangingStatus || addressDetails.length > 30}
              className="shrink-0 px-5 py-2 text-sm font-bold text-white bg-emerald-600 rounded-md hover:bg-emerald-700 transition-colors disabled:opacity-50"
            >
              {isConfirming ? "Se confirmă..." : "CONFIRMĂ COMANDA"}
            </button>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isConfirming || isChangingStatus}
              className="px-3 py-1.5 text-sm font-medium text-zinc-300 bg-zinc-800 border border-zinc-700 rounded-md hover:bg-zinc-700 transition-colors disabled:opacity-50"
            >
              Închide fereastra
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
