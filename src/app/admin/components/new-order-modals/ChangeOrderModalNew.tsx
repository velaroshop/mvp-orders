"use client";

import { useState, useEffect, useId, useRef } from "react";
import { Check, Minus, PencilLine, Plus, TriangleAlert, X } from "lucide-react";
import OrderChip from "./OrderChip";
import type { Order, SelectedVariation } from "@/lib/types";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiModal from "@/components/ui-new/Modal";

type RawUpsell = { upsellId?: string; id?: string; title?: string; productName?: string; productSku?: string | null; quantity?: number; price?: number; type?: string };

interface ProductOption {
  id: string;
  name: string;
  sku: string | null;
}

interface UpsellRow {
  upsellId?: string;
  title: string;
  productName?: string;
  productSku?: string | null;
  quantity: number;
  price: number;
  type: string;
}

export interface ChangeOrderData {
  productQuantity: number;
  unitPrice: number;
  upsells: UpsellRow[];
  shippingCost: number;
  subtotal: number;
  total: number;
  selectedVariations?: SelectedVariation[];
}

interface ChangeOrderModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (changes: ChangeOrderData) => Promise<void>;
}

function formatOrderNumber(orderNumber?: number, orderSeries?: string, fallbackId?: string): string {
  if (orderNumber != null) {
    const series = orderSeries ? orderSeries.replace(/-$/, "") : "";
    const num = String(orderNumber).padStart(5, "0");
    return series ? `${series}-${num}` : num;
  }
  return fallbackId?.slice(0, 8) || "";
}

export default function ChangeOrderModalNew({
  order,
  isOpen,
  onClose,
  onConfirm,
}: ChangeOrderModalProps) {
  const [productQuantity, setProductQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  const [upsells, setUpsells] = useState<UpsellRow[]>([]);
  const [shippingCost, setShippingCost] = useState(0);
  const [selectedVariations, setSelectedVariations] = useState<SelectedVariation[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Add product state
  const [availableProducts, setAvailableProducts] = useState<ProductOption[]>([]);
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const addProductRef = useRef<HTMLDivElement>(null);
  const formId = useId();

  // Fetch products when modal opens
  useEffect(() => {
    if (isOpen) {
      fetch("/api/products/active")
        .then((res) => res.json())
        .then((data) => setAvailableProducts(data.products || []))
        .catch(() => setAvailableProducts([]));
    }
  }, [isOpen]);

  // Close dropdown on outside click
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

  useEffect(() => {
    if (isOpen && order) {
      const qty = order.productQuantity || 1;
      setProductQuantity(qty);
      setUnitPrice(qty > 0 ? (order.subtotal || 0) / qty : 0);
      setShippingCost(order.shippingCost || 0);
      setSubmitError(null);
      setIsSubmitting(false);

      // Clone upsells
      const rawUpsells = order.upsells || [];
      if (Array.isArray(rawUpsells)) {
        setUpsells(
          (rawUpsells as unknown as RawUpsell[]).map((u) => ({
            upsellId: u.upsellId || u.id,
            title: u.title || u.productName || "Upsell",
            productName: u.productName,
            productSku: u.productSku,
            quantity: u.quantity || 1,
            price: u.price || 0,
            type: u.type || "presale",
          }))
        );
      } else {
        setUpsells([]);
      }

      // Clone selected variations
      const rawVariations = order.selectedVariations || [];
      setSelectedVariations(Array.isArray(rawVariations) ? [...rawVariations] : []);
    }
  }, [isOpen, order]);

  if (!isOpen || !order) return null;

  const subtotal = unitPrice * productQuantity;
  const upsellsTotal = upsells.reduce((sum, u) => sum + u.price * u.quantity, 0);
  const total = subtotal + upsellsTotal + shippingCost;

  function handleRemoveUpsell(index: number) {
    setUpsells((prev) => prev.filter((_, i) => i !== index));
  }

  function handleUpsellChange(index: number, field: "quantity" | "price", value: number) {
    setUpsells((prev) =>
      prev.map((u, i) => (i === index ? { ...u, [field]: value } : u))
    );
  }

  function handleAddProduct(product: ProductOption) {
    setUpsells((prev) => [
      ...prev,
      {
        upsellId: product.id,
        title: product.name,
        productName: product.name,
        productSku: product.sku,
        quantity: 1,
        price: 0,
        type: "presale",
      },
    ]);
    setIsAddProductOpen(false);
    setProductSearch("");
  }

  const filteredProducts = availableProducts.filter((p) => {
    const q = productSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.sku && p.sku.toLowerCase().includes(q))
    );
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    // Validate variation quantities sum
    if (selectedVariations.length > 0) {
      const totalVarQty = selectedVariations.reduce((sum, v) => sum + v.quantity, 0);
      if (totalVarQty !== productQuantity) {
        setSubmitError(`Suma variantelor (${totalVarQty}) trebuie să fie egală cu cantitatea produsului (${productQuantity}).`);
        return;
      }
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const filteredVariations = selectedVariations.filter(v => v.quantity > 0);
      await onConfirm({
        productQuantity,
        unitPrice,
        upsells,
        shippingCost,
        subtotal,
        total,
        selectedVariations: filteredVariations.length > 0 ? filteredVariations : undefined,
      });
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Eroare la modificarea comenzii"
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const orderLabel = formatOrderNumber(order.orderNumber, order.orderSeries, order.id);
  const totalVarQty = selectedVariations.reduce((sum, v) => sum + v.quantity, 0);
  const variationsValid = totalVarQty === productQuantity;
  const sectionLabel = "mb-2 text-xs font-semibold uppercase tracking-wide text-ui-t3";
  const stepBtn = "grid h-8 w-8 place-items-center rounded-lg border border-ui-line2 text-ui-t1 hover:bg-ui-raised disabled:cursor-not-allowed disabled:opacity-30";

  return (
    <UiModal
      size="lg"
      onClose={onClose}
      busy={isSubmitting}
      title="Modifică comanda"
      icon={<PencilLine className="h-5 w-5" />}
      iconTone="amber"
      subtitle={<OrderChip label={orderLabel} status={order.status} />}
      footer={
        <>
          <UiButton size="lg" className="sm:!h-9" onClick={onClose}>Renunță</UiButton>
          <UiButton size="lg" className="sm:!h-9 !bg-ui-amber-fg !text-ui-surface hover:brightness-110" type="submit" form={formId} loading={isSubmitting}>
            {!isSubmitting && <Check className="h-4 w-4" aria-hidden="true" />}
            {isSubmitting ? "Se salvează..." : "Salvează modificările"}
          </UiButton>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-5">
        {/* Main product */}
        <div>
          <p className={sectionLabel}>Produs principal</p>
          <p className="mb-1 text-sm font-medium text-ui-t1">{order.productName || "Produs"}</p>
          {order.productSku && <p className="mb-3 text-xs text-ui-t3">SKU: {order.productSku}</p>}
          <div className="grid grid-cols-2 gap-3">
            <UiField label="Cantitate">
              <UiInput type="number" min={1} step={1} value={productQuantity} onChange={(e) => setProductQuantity(Math.max(1, parseInt(e.target.value) || 1))} />
            </UiField>
            <UiField label="Preț unitar (RON)">
              <UiInput type="number" min={0} step={0.01} value={unitPrice} onChange={(e) => setUnitPrice(Math.max(0, parseFloat(e.target.value) || 0))} />
            </UiField>
          </div>
          <p className="mt-2 text-xs text-ui-t3">Subtotal: <span className="text-ui-t1">{subtotal.toFixed(2)} RON</span></p>
        </div>

        {/* Variations */}
        {selectedVariations.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-ui-t3">Variante selectate</p>
              <UiBadge tone={variationsValid ? "green" : "red"} className="!h-5 !px-2 !text-[11px]">{totalVarQty}/{productQuantity} buc.</UiBadge>
            </div>
            <div className="space-y-2">
              {selectedVariations.map((variation, index) => (
                <div key={variation.productId} className="flex items-center gap-3 rounded-xl bg-ui-raised p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ui-t1">{variation.name}</p>
                    <p className="text-xs text-ui-t3">SKU: {variation.sku}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      aria-label="Scade cantitatea"
                      disabled={variation.quantity <= 0}
                      onClick={() => setSelectedVariations((prev) => prev.map((v, i) => (i === index ? { ...v, quantity: Math.max(0, v.quantity - 1) } : v)))}
                      className={stepBtn}
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="w-6 text-center text-sm font-bold text-ui-t1">{variation.quantity}</span>
                    <button
                      type="button"
                      aria-label="Crește cantitatea"
                      onClick={() => setSelectedVariations((prev) => prev.map((v, i) => (i === index ? { ...v, quantity: v.quantity + 1 } : v)))}
                      className={stepBtn}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {!variationsValid && (
              <p className="mt-1.5 text-xs text-ui-red-fg">Suma variantelor ({totalVarQty}) trebuie să fie egală cu cantitatea produsului ({productQuantity}).</p>
            )}
          </div>
        )}

        {/* Upsells */}
        <div>
          <p className={sectionLabel}>Produse adiționale {upsells.length > 0 && `(${upsells.length})`}</p>
          {upsells.length > 0 && (
            <div className="mb-3 space-y-3">
              {upsells.map((upsell, index) => (
                <div key={index} className="rounded-xl bg-ui-raised p-3">
                  <div className="mb-2 flex items-start justify-between">
                    <div>
                      <p className="text-sm text-ui-t1">{upsell.title || upsell.productName}</p>
                      <UiBadge tone={upsell.type === "postsale" ? "purple" : "green"} className="!h-5 !px-2 !text-[10px]">{upsell.type}</UiBadge>
                    </div>
                    <button type="button" onClick={() => handleRemoveUpsell(index)} className="ml-2 grid h-7 w-7 place-items-center rounded-lg text-ui-red-fg hover:bg-ui-red-bg" title="Elimină produs" aria-label="Elimină produs">
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <UiField label="Cant.">
                      <UiInput type="number" min={1} step={1} value={upsell.quantity} onChange={(e) => handleUpsellChange(index, "quantity", Math.max(1, parseInt(e.target.value) || 1))} className="!h-9 !text-xs" />
                    </UiField>
                    <UiField label="Preț (RON)">
                      <UiInput type="number" min={0} step={0.01} value={upsell.price} onChange={(e) => handleUpsellChange(index, "price", Math.max(0, parseFloat(e.target.value) || 0))} className="!h-9 !text-xs" />
                    </UiField>
                    <div>
                      <span className="mb-[5px] block text-[12.5px] font-semibold text-ui-t2">Total</span>
                      <p className="py-2 text-xs text-ui-t1">{(upsell.price * upsell.quantity).toFixed(2)} RON</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add product button + list */}
          <div className="relative" ref={addProductRef}>
            <button
              type="button"
              onClick={() => setIsAddProductOpen(!isAddProductOpen)}
              className="w-full rounded-xl border border-dashed border-ui-line2 px-3 py-2.5 text-left text-xs font-semibold text-ui-accent-fg transition-colors hover:bg-ui-raised"
            >
              + Adaugă produs
            </button>
            {isAddProductOpen && (
              <div className="absolute inset-x-0 z-20 mt-1 flex max-h-52 flex-col rounded-xl border border-ui-line bg-ui-surface shadow-ui">
                <div className="border-b border-ui-line p-2">
                  <UiInput type="text" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Caută produs..." autoFocus className="!h-9 !text-xs" />
                </div>
                <div className="flex-1 overflow-y-auto">
                  {filteredProducts.length === 0 ? (
                    <p className="px-3 py-3 text-center text-xs text-ui-t3">Niciun produs găsit</p>
                  ) : (
                    filteredProducts.map((product) => (
                      <button key={product.id} type="button" onClick={() => handleAddProduct(product)} className="flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-ui-raised">
                        <span className="text-ui-t1">{product.name}</span>
                        {product.sku && <span className="ml-2 text-ui-t3">{product.sku}</span>}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Shipping */}
        <UiField label="Cost livrare (RON)">
          <UiInput type="number" min={0} step={0.01} value={shippingCost} onChange={(e) => setShippingCost(Math.max(0, parseFloat(e.target.value) || 0))} />
        </UiField>

        {/* Total summary */}
        <div className="space-y-1 rounded-xl bg-ui-raised p-3">
          <div className="flex justify-between text-xs text-ui-t3"><span>Subtotal produs</span><span>{subtotal.toFixed(2)} RON</span></div>
          {upsellsTotal > 0 && <div className="flex justify-between text-xs text-ui-t3"><span>Upsells</span><span>{upsellsTotal.toFixed(2)} RON</span></div>}
          <div className="flex justify-between text-xs text-ui-t3"><span>Livrare</span><span>{shippingCost.toFixed(2)} RON</span></div>
          <div className="flex justify-between border-t border-ui-line pt-2 text-sm font-bold text-ui-t1"><span>TOTAL</span><span className="text-ui-accent-fg">{total.toFixed(2)} RON</span></div>
        </div>

        {order.helpshipOrderId && (
          <UiBanner tone="warning">
            <span className="flex items-center gap-2"><TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />Comanda va fi recreată în Helpship (anulare + creare nouă)</span>
          </UiBanner>
        )}

        {submitError && <UiBanner tone="error">{submitError}</UiBanner>}
      </form>
    </UiModal>
  );
}
