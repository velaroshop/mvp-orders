"use client";

import { Fragment, useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, ChevronDown, CircleCheck, CircleX, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import ImageUploadInput from "@/app/admin/components/ImageUploadInput";
import SalesAnalysisModal from "@/app/admin/components/SalesAnalysisModal";
import WhatsAppIcon from "@/app/admin/components/WhatsAppIcon";
import { SortableList, SortableRow, arrayMove } from "@/components/page-editor/SortableList";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import { UiField, UiSelect, UiTextarea } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiModal from "@/components/ui-new/Modal";
import UiSwitch from "@/components/ui-new/Switch";
import type { LandingPage, Product, Upsell } from "./LandingPagesClassic";

function formatPrice(price: number | undefined) {
  if (price === undefined || price === null) return "-";
  return new Intl.NumberFormat("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(price);
}

const pill = "inline-flex h-8 items-center whitespace-nowrap rounded-lg px-3 text-[12.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40";
const iconBtn = "grid h-8 w-8 place-items-center rounded-lg text-ui-t3 transition-colors hover:bg-ui-raised";

/** One upsell line (presale or postsale): title, status, numbers and the four actions. */
function UpsellRow({ upsell, handle, onToggle, onEdit, onCopy, onDelete }: {
  upsell: Upsell; handle?: React.ReactNode; onToggle: () => void; onEdit: () => void; onCopy: () => void; onDelete: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-ui-line bg-ui-surface p-2.5">
      {handle}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-ui-t1">{upsell.title}</p>
          <UiBadge tone={upsell.active ? "green" : "red"}>{upsell.active ? "Activ" : "Inactiv"}</UiBadge>
          {upsell.product?.status === "inactive" && <UiBadge tone="orange">⚠️ Produs Inactiv</UiBadge>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ui-t3">
          <span>{upsell.product?.name} {upsell.product?.sku && `(${upsell.product.sku})`}</span>
          <span>Cant: {upsell.quantity}</span>
          <span className="font-semibold text-ui-green-fg">
            {Number(upsell.price) === 0 ? "GRATIS" : `${formatPrice(upsell.price)} RON/buc`}
            {Number(upsell.price) !== 0 && upsell.quantity > 1 && ` · total ${formatPrice(upsell.price * upsell.quantity)} RON`}
          </span>
          <span>SRP {formatPrice(upsell.srp)} RON</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button type="button" onClick={(e) => { e.stopPropagation(); onToggle(); }} title={upsell.active ? "Dezactivează" : "Activează"} aria-label={upsell.active ? "Dezactivează" : "Activează"} className={`${iconBtn} ${upsell.active ? "!text-ui-green-fg" : ""}`}>
          {upsell.active ? <CircleCheck className="h-4 w-4" /> : <CircleX className="h-4 w-4" />}
        </button>
        <button type="button" onClick={(e) => { e.stopPropagation(); onEdit(); }} title="Editează upsell" aria-label="Editează upsell" className={iconBtn}>
          <Pencil className="h-4 w-4" />
        </button>
        <button type="button" onClick={(e) => { e.stopPropagation(); onCopy(); }} title="Copiază în alt LP" aria-label="Copiază în alt LP" className={iconBtn}>
          <Copy className="h-4 w-4" />
        </button>
        <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(); }} title="Șterge upsell" aria-label="Șterge upsell" className={`${iconBtn} hover:!text-ui-red-fg`}>
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function LandingPagesNew() {
  const { data: session } = useSession();
  const router = useRouter();
  const user = session?.user as { activePlan?: string; activeRole?: string; isSuperadminOrg?: boolean; activeOrganizationId?: string; organizations?: { id: string; slug?: string }[] } | undefined;
  const activePlan = user?.activePlan || "pro";
  const userRole = user?.activeRole;
  const isSuperadminOrg = user?.isSuperadminOrg;
  const isSuperadmin = userRole === "owner" && isSuperadminOrg === true;
  const activeOrgId = user?.activeOrganizationId;
  const orgSlug = (user?.organizations || []).find((o) => o.id === activeOrgId)?.slug || "";
  const isProPlan = activePlan === "pro";
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);
  const [upsellsByLandingPage, setUpsellsByLandingPage] = useState<Record<string, Upsell[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [embedModalOpen, setEmbedModalOpen] = useState<string | null>(null);
  const [embedModalType, setEmbedModalType] = useState<"form" | "thankyou">("form");
  const [deleteModalOpen, setDeleteModalOpen] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editUpsellModal, setEditUpsellModal] = useState<Upsell | null>(null);
  const [editUpsellFree, setEditUpsellFree] = useState(false);
  const [isEditingUpsell, setIsEditingUpsell] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [deleteUpsellModal, setDeleteUpsellModal] = useState<Upsell | null>(null);
  const [isDeletingUpsell, setIsDeletingUpsell] = useState(false);
  const [copyUpsellModal, setCopyUpsellModal] = useState<Upsell | null>(null);
  const [isCopyingUpsell, setIsCopyingUpsell] = useState(false);
  const [selectedCopyTargets, setSelectedCopyTargets] = useState<string[]>([]);
  const [salesModal, setSalesModal] = useState<{ pageId: string; pageName: string } | null>(null);
  // Own pages (superadmin only): the page linked to each landing page, and the "create page" dialog
  const [ownPages, setOwnPages] = useState<{ id: string; slug: string; landing_page_id: string | null }[]>([]);
  const [createOwnPage, setCreateOwnPage] = useState<{ landingPageId: string; title: string; slug: string; domainId: string } | null>(null);
  const [usableDomains, setUsableDomains] = useState<{ id: string; hostname: string }[]>([]);
  const [creatingOwnPage, setCreatingOwnPage] = useState(false);
  const [createOwnPageError, setCreateOwnPageError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSuperadmin) return;
    fetch("/api/own-pages")
      .then((res) => (res.ok ? res.json() : { pages: [] }))
      .then((data) => setOwnPages(data.pages ?? []))
      .catch(() => {});
    fetch("/api/domains")
      .then((res) => (res.ok ? res.json() : { domains: [] }))
      .then((data) => setUsableDomains((data.domains ?? []).filter((d: { status: string }) => d.status === "verified" || d.status === "active")))
      .catch(() => {});
  }, [isSuperadmin]);

  async function submitCreateOwnPage(e: React.FormEvent) {
    e.preventDefault();
    if (!createOwnPage) return;
    setCreatingOwnPage(true);
    setCreateOwnPageError(null);
    try {
      const res = await fetch("/api/own-pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: createOwnPage.slug, title: createOwnPage.title, landingPageId: createOwnPage.landingPageId, domainId: createOwnPage.domainId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateOwnPageError(data.error || "Nu am putut crea pagina.");
        return;
      }
      router.push(`/admin/pages/${data.page.id}`);
    } finally {
      setCreatingOwnPage(false);
    }
  }

  useEffect(() => {
    fetchLandingPages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchLandingPages() {
    try {
      setIsLoading(true);
      const response = await fetch("/api/landing-pages");

      if (!response.ok) {
        throw new Error("Failed to fetch landing pages");
      }

      const data = await response.json();

      setLandingPages(data.landingPages || []);

      // Fetch upsells for all landing pages
      fetchAllUpsells();
    } catch (err) {
      console.error("Error fetching landing pages:", err);
      setError(err instanceof Error ? err.message : "Failed to load landing pages");
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchAllUpsells() {
    try {
      const response = await fetch("/api/upsells");

      if (!response.ok) {
        console.error("Failed to fetch upsells", response.status);
        return;
      }

      const data = await response.json();
      const upsells: Upsell[] = data.upsells || [];

      // Group upsells by landing page ID
      const grouped: Record<string, Upsell[]> = {};
      upsells.forEach((upsell) => {
        const landingPageId = upsell.landing_page_id;
        if (!grouped[landingPageId]) {
          grouped[landingPageId] = [];
        }
        grouped[landingPageId].push({
          id: upsell.id,
          title: upsell.title,
          description: upsell.description,
          type: upsell.type,
          quantity: upsell.quantity,
          price: upsell.price,
          srp: upsell.srp,
          active: upsell.active,
          display_order: upsell.display_order,
          media_url: upsell.media_url,
          product_id: upsell.product_id,
          landing_page_id: upsell.landing_page_id,
          product: upsell.product,
          landing_page: upsell.landing_page,
        });
      });

      setUpsellsByLandingPage(grouped);
    } catch (err) {
      console.error("Error fetching upsells:", err);
    }
  }

  async function handleDelete() {
    if (!deleteModalOpen) return;

    try {
      setIsDeleting(true);
      const response = await fetch(`/api/landing-pages/${deleteModalOpen}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete landing page");
      }

      // Close modal and refresh the list
      setDeleteModalOpen(null);
      fetchLandingPages();
    } catch (err) {
      console.error("Error deleting landing page:", err);
      alert(err instanceof Error ? err.message : "Failed to delete landing page");
    } finally {
      setIsDeleting(false);
    }
  }

  async function fetchProducts() {
    try {
      const response = await fetch("/api/products?forUpsells=1");
      if (!response.ok) {
        console.error("Failed to fetch products");
        return;
      }
      const data = await response.json();
      setProducts(data.products || []);
    } catch (err) {
      console.error("Error fetching products:", err);
    }
  }

  async function handleUpdateUpsell(e: React.FormEvent) {
    e.preventDefault();
    if (!editUpsellModal) return;

    try {
      setIsEditingUpsell(true);
      const response = await fetch(`/api/upsells/${editUpsellModal.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editUpsellModal.title,
          description: editUpsellModal.description,
          product_id: editUpsellModal.product_id,
          quantity: editUpsellModal.quantity,
          srp: editUpsellModal.srp,
          price: editUpsellModal.price,
          media_url: editUpsellModal.media_url,
          active: editUpsellModal.active,
          display_order: editUpsellModal.display_order,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update upsell");
      }

      setEditUpsellModal(null);
      fetchAllUpsells();
    } catch (err) {
      console.error("Error updating upsell:", err);
      alert(err instanceof Error ? err.message : "Failed to update upsell");
    } finally {
      setIsEditingUpsell(false);
    }
  }

  /** Drag and drop in the presale list: the new order is saved as display_order 0, 1, 2... (only rows whose number changed) */
  async function handleMovePresaleUpsell(landingPageId: string, from: number, to: number) {
    const all = upsellsByLandingPage[landingPageId] || [];
    const presale = all.filter((u) => u.type === "presale");
    const moved = arrayMove(presale, from, to).map((u, i) => ({ ...u, display_order: i }));
    const changed = moved.filter((u) => presale.find((p) => p.id === u.id)?.display_order !== u.display_order);

    // Show the new order right away, put the old one back if saving fails
    setUpsellsByLandingPage((prev) => ({
      ...prev,
      [landingPageId]: [...moved, ...all.filter((u) => u.type !== "presale")],
    }));
    try {
      const results = await Promise.all(
        changed.map((u) =>
          fetch(`/api/upsells/${u.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ display_order: u.display_order }),
          })
        )
      );
      if (results.some((r) => !r.ok)) throw new Error("Failed to save order");
    } catch (err) {
      console.error("Error saving upsell order:", err);
      alert("Nu am putut salva ordinea. Reîncarc lista.");
      fetchAllUpsells();
    }
  }

  function openEditUpsellModal(upsell: Upsell) {
    setEditUpsellFree(upsell.type === "presale" && Number(upsell.price) === 0);
    setEditUpsellModal({ ...upsell });
    if (products.length === 0) {
      fetchProducts();
    }
  }

  async function handleDeleteUpsell() {
    if (!deleteUpsellModal) return;

    try {
      setIsDeletingUpsell(true);
      const response = await fetch(`/api/upsells/${deleteUpsellModal.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete upsell");
      }

      setDeleteUpsellModal(null);
      fetchAllUpsells();
    } catch (err) {
      console.error("Error deleting upsell:", err);
      alert(err instanceof Error ? err.message : "Failed to delete upsell");
    } finally {
      setIsDeletingUpsell(false);
    }
  }

  async function handleCopyUpsell() {
    if (!copyUpsellModal || selectedCopyTargets.length === 0) return;

    try {
      setIsCopyingUpsell(true);
      let successCount = 0;
      let failCount = 0;

      for (const targetLpId of selectedCopyTargets) {
        try {
          const response = await fetch("/api/upsells", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              landing_page_id: targetLpId,
              type: copyUpsellModal.type,
              product_id: copyUpsellModal.product_id,
              title: copyUpsellModal.title,
              description: copyUpsellModal.description || undefined,
              quantity: copyUpsellModal.quantity,
              srp: copyUpsellModal.srp,
              price: copyUpsellModal.price,
              media_url: copyUpsellModal.media_url || undefined,
              active: false,
              display_order: copyUpsellModal.display_order,
            }),
          });

          if (response.ok) {
            successCount++;
          } else {
            failCount++;
          }
        } catch {
          failCount++;
        }
      }

      setCopyUpsellModal(null);
      setSelectedCopyTargets([]);
      fetchAllUpsells();

      if (failCount === 0) {
        alert(`Upsell copiat cu succes în ${successCount} landing page${successCount > 1 ? "s" : ""}`);
      } else {
        alert(`Copiat: ${successCount} reușite, ${failCount} eșuate`);
      }
    } catch (err) {
      console.error("Error copying upsell:", err);
      alert("Eroare la copierea upsell-ului");
    } finally {
      setIsCopyingUpsell(false);
    }
  }

  async function handleToggleUpsellActive(upsellId: string, currentActive: boolean) {
    try {
      const res = await fetch(`/api/upsells/${upsellId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !currentActive }),
      });
      if (!res.ok) throw new Error("Failed to toggle upsell");
      await fetchAllUpsells();
    } catch (err) {
      console.error("Error toggling upsell:", err);
    }
  }

  async function handleToggleWhatsApp(landingPageId: string, currentEnabled: boolean) {
    const setEnabled = (enabled: boolean) =>
      setLandingPages((prev) =>
        prev.map((p) => (p.id === landingPageId ? { ...p, whatsapp_confirmation_enabled: enabled } : p))
      );

    setEnabled(!currentEnabled);
    try {
      const response = await fetch(`/api/landing-pages/${landingPageId}/whatsapp`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !currentEnabled }),
      });
      if (!response.ok) throw new Error("Failed to update WhatsApp setting");
    } catch (err) {
      console.error("Error updating WhatsApp setting:", err);
      setEnabled(currentEnabled);
      alert("Nu am putut salva setarea WhatsApp.");
    }
  }

  async function handleChangeFormVariant(pageId: string, newVariant: number) {
    try {
      await fetch(`/api/landing-pages/${pageId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ form_variant: newVariant }),
      });
      setLandingPages((prev) => prev.map((lp) => (lp.id === pageId ? { ...lp, form_variant: newVariant } : lp)));
    } catch (err) {
      console.error("Failed to update form variant:", err);
    }
  }

  async function handleChangeThankYouCta(pageId: string, enabled: boolean) {
    try {
      const res = await fetch(`/api/landing-pages/${pageId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ show_thank_you_cta: enabled }),
      });
      if (!res.ok) throw new Error("Request failed");
      setLandingPages((prev) => prev.map((lp) => (lp.id === pageId ? { ...lp, show_thank_you_cta: enabled } : lp)));
    } catch (err) {
      console.error("Failed to update thank-you CTA:", err);
    }
  }

  function toggleRowExpansion(pageId: string) {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(pageId)) {
      newExpanded.delete(pageId);
    } else {
      newExpanded.add(pageId);
    }
    setExpandedRows(newExpanded);
  }

  function getWidgetUrl(slug: string) {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/widget?slug=${slug}`;
  }

  function getEmbedCode(slug: string, type: "form" | "thankyou" = "form") {
    if (typeof window === "undefined") return "";
    const origin = window.location.origin;

    if (type === "thankyou") {
      return `<!-- Thank You Page Embed (Post-Purchase) -->
<script src="${origin}/thank-you-embed.js" defer></script>
<div id="${orgSlug}-thank-you"></div>`;
    }

    const containerId = `${orgSlug}-widget-${slug}`;
    return `<!-- Widget Embed with Tracking -->
<script src="${origin}/embed.js" defer></script>
<div id="${containerId}"></div>`;
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text).then(() => {
      alert("Cod copiat în clipboard!");
    });
  }

  const embedPage = embedModalOpen ? landingPages.find((p) => p.id === embedModalOpen) : undefined;
  const linkBtn = `${pill} bg-ui-raised text-ui-t1 hover:bg-ui-line`;

  function renderUpsellRow(upsell: Upsell, handle?: React.ReactNode) {
    return (
      <UpsellRow
        upsell={upsell}
        handle={handle}
        onToggle={() => handleToggleUpsellActive(upsell.id, upsell.active)}
        onEdit={() => openEditUpsellModal(upsell)}
        onCopy={() => { setCopyUpsellModal(upsell); setSelectedCopyTargets([]); }}
        onDelete={() => setDeleteUpsellModal(upsell)}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold text-ui-t1">Pagini de vânzare</h1>
          <p className="mt-0.5 text-sm text-ui-t3">Gestionează paginile și campaniile tale</p>
        </div>
        <Link href="/admin/landing-pages/new" className="inline-flex h-10 items-center gap-2 rounded-[9px] bg-ui-accent px-4 text-sm font-semibold text-white hover:bg-ui-accent-h">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Pagină nouă
        </Link>
      </div>

      {isLoading ? (
        <UiCard className="p-6 text-center"><p className="text-sm text-ui-t3">Se încarcă paginile...</p></UiCard>
      ) : error ? (
        <UiBanner tone="error">{error}</UiBanner>
      ) : landingPages.length === 0 ? (
        <UiCard className="p-6 text-center">
          <p className="mb-3 text-sm text-ui-t3">Nicio pagină de vânzare adăugată.</p>
          <Link href="/admin/landing-pages/new" className="inline-flex h-10 items-center rounded-[9px] bg-ui-accent px-4 text-sm font-semibold text-white hover:bg-ui-accent-h">
            Creează prima pagină
          </Link>
        </UiCard>
      ) : (
        <UiCard className="overflow-hidden">
          <div className="hidden grid-cols-[1.4fr_1.2fr_auto] gap-4 border-b border-ui-line bg-ui-raised/50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-ui-t3 md:grid">
            <span>Nume</span>
            <span>Produs</span>
            <span className="min-w-[150px]">Status</span>
          </div>
          <ul className="divide-y divide-ui-line">
            {landingPages.map((page) => {
              const expanded = expandedRows.has(page.id);
              const own = isSuperadmin ? ownPages.find((p) => p.landing_page_id === page.id) : undefined;
              const presaleUpsells = (upsellsByLandingPage[page.id] || []).filter((u) => u.type === "presale");
              const postsaleUpsells = (upsellsByLandingPage[page.id] || []).filter((u) => u.type === "postsale");
              return (
                <Fragment key={page.id}>
                  <li className={`transition-opacity ${expanded ? "bg-ui-raised/40" : expandedRows.size > 0 ? "pointer-events-none opacity-50" : ""}`}>
                    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 ${expanded ? "border-l-2 border-ui-accent" : "border-l-2 border-transparent"}`}>
                      <button
                        type="button"
                        onClick={() => toggleRowExpansion(page.id)}
                        aria-expanded={expanded}
                        className="grid min-w-0 flex-1 basis-64 gap-x-4 gap-y-1 text-left md:grid-cols-[1.4fr_1.2fr]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-ui-t1">{page.name}</span>
                          <span className="block truncate text-xs text-ui-t3">{page.slug}</span>
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm text-ui-t1">{page.products?.name || "-"}</span>
                          {page.products?.sku && <span className="block truncate text-xs text-ui-t3">SKU: {page.products.sku}</span>}
                        </span>
                      </button>
                      <div className="flex min-w-[150px] items-center gap-2">
                        <UiBadge tone={page.status === "published" ? "green" : page.status === "archived" ? "gray" : "orange"}>
                          {page.status === "published" ? "Publicat" : page.status === "archived" ? "Arhivat" : "Draft"}
                        </UiBadge>
                        {isSuperadmin && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleWhatsApp(page.id, page.whatsapp_confirmation_enabled === true);
                            }}
                            title={page.whatsapp_confirmation_enabled ? "Confirmare WhatsApp activă — click pentru oprire" : "Confirmare WhatsApp oprită — click pentru activare"}
                            aria-pressed={page.whatsapp_confirmation_enabled === true}
                            className={`rounded-md p-1 transition-colors ${page.whatsapp_confirmation_enabled ? "bg-[#25D366]/15 text-[#25D366]" : "text-ui-t3 hover:text-ui-t2"}`}
                          >
                            <WhatsAppIcon className="h-4 w-4" />
                          </button>
                        )}
                        {page.products?.status === "inactive" && <UiBadge tone="orange">⚠️ Produs Inactiv</UiBadge>}
                        <ChevronDown className={`ml-auto h-4 w-4 shrink-0 text-ui-t3 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
                      </div>
                    </div>

                    {expanded && (
                      <div className="space-y-4 border-l-2 border-ui-accent px-4 pb-4 pt-1">
                        {/* Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={getWidgetUrl(page.slug)} target="_blank" rel="noopener noreferrer" className={`${pill} bg-ui-accent text-white hover:bg-ui-accent-h`}>
                              Formular
                            </Link>
                            {page.sales_page_url && (
                              <a href={page.sales_page_url} target="_blank" rel="noopener noreferrer" title={page.sales_page_url} className={linkBtn}>
                                Vezi LP
                              </a>
                            )}
                            <button type="button" onClick={() => { setEmbedModalOpen(page.id); setEmbedModalType("form"); }} className={linkBtn}>
                              Embed formular
                            </button>
                            <button type="button" onClick={() => { setEmbedModalOpen(page.id); setEmbedModalType("thankyou"); }} className={`${pill} bg-ui-purple-bg text-ui-purple-fg hover:brightness-110`}>
                              Embed post-purchase
                            </button>
                            <a href={`/thank-you-preview?preview=${page.id}`} target="_blank" rel="noopener noreferrer" className={`${pill} bg-ui-purple-bg text-ui-purple-fg hover:brightness-110`}>
                              Preview post-purchase
                            </a>
                            {isSuperadmin && (own ? (
                              <Link href={`/admin/pages/${own.id}`} onClick={(e) => e.stopPropagation()} className={`${pill} bg-ui-blue-bg text-ui-blue-fg hover:brightness-110`}>
                                Pagină proprie
                              </Link>
                            ) : (
                              <button
                                type="button"
                                disabled={usableDomains.length === 0}
                                title={usableDomains.length === 0 ? "Mai întâi adaugă și verifică un domeniu (Pagini proprii → Domenii)" : undefined}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCreateOwnPageError(null);
                                  setCreateOwnPage({ landingPageId: page.id, title: page.name, slug: page.slug.toLowerCase(), domainId: usableDomains[0]?.id ?? "" });
                                }}
                                className={`${pill} bg-ui-blue-bg text-ui-blue-fg hover:brightness-110`}
                              >
                                + Pagină proprie
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setSalesModal({ pageId: page.id, pageName: page.name }); }}
                              className={`${pill} bg-ui-green-bg text-ui-green-fg hover:brightness-110`}
                            >
                              Vânzări
                            </button>
                            <button type="button" onClick={() => toggleRowExpansion(page.id)} className={`${pill} text-ui-t3 hover:text-ui-t1`}>
                              Ascunde
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <Link href={`/admin/landing-pages/${page.id}/edit`} className={linkBtn}>Editează</Link>
                            <button type="button" onClick={() => setDeleteModalOpen(page.id)} className={`${pill} bg-ui-red-bg text-ui-red-fg hover:brightness-110`}>
                              Șterge
                            </button>
                          </div>
                        </div>

                        {/* Form variant + thank-you CTA */}
                        <div className="grid gap-3 border-t border-ui-line pt-3 sm:grid-cols-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <label htmlFor={`variant-${page.id}`} className="text-xs text-ui-t3">📋 Varianta formular</label>
                            <UiSelect
                              id={`variant-${page.id}`}
                              value={page.form_variant || 1}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => handleChangeFormVariant(page.id, parseInt(e.target.value))}
                              className="!h-9 !w-auto !text-[13px]"
                            >
                              <option value={1}>V1 — Clasic</option>
                              <option value={2}>V2 — Oferte sus</option>
                              <option value={3}>V3 — Oferte sus + câmpuri noi</option>
                            </UiSelect>
                          </div>
                          <UiSwitch checked={!!page.show_thank_you_cta} onChange={(enabled) => handleChangeThankYouCta(page.id, enabled)}>
                            <span className="text-[13px] text-ui-t2">🛍️ Buton spre homepage pe pagina de mulțumire</span>
                          </UiSwitch>
                        </div>

                        {/* Pricing */}
                        <div className="border-t border-ui-line pt-3">
                          <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-ui-t2">Detalii prețuri</h4>
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                            {([["Preț 1", page.price_1], ["Preț 2", page.price_2], ["Preț 3", page.price_3], ["Preț livrare", page.shipping_price]] as const).map(([label, value]) => (
                              <div key={label}>
                                <div className="mb-1 text-[11px] font-semibold uppercase text-ui-t3">{label}</div>
                                <div className="text-sm text-ui-t1">{formatPrice(value)} RON</div>
                              </div>
                            ))}
                            <div>
                              <div className="mb-1 text-[11px] font-semibold uppercase text-ui-t3">Post-purchase</div>
                              {page.post_purchase_status ? (
                                <span className="inline-grid h-5 w-5 place-items-center rounded-full bg-ui-green-bg text-ui-green-fg" title="Activ"><Check className="h-3 w-3" aria-label="Activ" /></span>
                              ) : (
                                <span className="inline-grid h-5 w-5 place-items-center rounded-full bg-ui-gray-bg text-ui-gray-fg" title="Inactiv"><CircleX className="h-3 w-3" aria-label="Inactiv" /></span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Upsells - only visible on PRO plan */}
                        {isProPlan ? (
                          <>
                            <div className="border-t border-ui-line pt-3">
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <h4 className="text-xs font-bold uppercase tracking-wide text-ui-t2">Upsell-uri presale</h4>
                                <UiButton variant="primary" size="sm" onClick={() => router.push(`/admin/landing-pages/${page.id}/upsells/add?type=presale`)}>
                                  + Adaugă Presale
                                </UiButton>
                              </div>
                              <div className="rounded-xl border border-ui-line bg-ui-raised/30 p-3">
                                {presaleUpsells.length === 0 ? (
                                  <p className="text-xs italic text-ui-t3">Nu există upsells presale configurate</p>
                                ) : (
                                  <SortableList ids={presaleUpsells.map((u) => u.id)} onMove={(from, to) => handleMovePresaleUpsell(page.id, from, to)}>
                                    <div className="space-y-2">
                                      {presaleUpsells.map((upsell) => (
                                        <SortableRow key={upsell.id} id={upsell.id} as="div">
                                          {(handle) => renderUpsellRow(upsell, handle)}
                                        </SortableRow>
                                      ))}
                                    </div>
                                  </SortableList>
                                )}
                              </div>
                            </div>

                            <div className="border-t border-ui-line pt-3">
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <h4 className="text-xs font-bold uppercase tracking-wide text-ui-t2">Upsell-uri postsale</h4>
                                <UiButton variant="primary" size="sm" title="Adaugă postsale upsell" onClick={() => router.push(`/admin/landing-pages/${page.id}/upsells/add?type=postsale`)}>
                                  + Adaugă Postsale
                                </UiButton>
                              </div>
                              <div className="rounded-xl border border-ui-line bg-ui-raised/30 p-3">
                                {postsaleUpsells.length === 0 ? (
                                  <p className="text-xs italic text-ui-t3">Nu există upsells postsale configurate</p>
                                ) : (
                                  <div className="space-y-2">
                                    {postsaleUpsells.map((upsell) => (
                                      <Fragment key={upsell.id}>{renderUpsellRow(upsell)}</Fragment>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="border-t border-ui-line pt-3">
                            <div className="rounded-xl border border-ui-line bg-ui-raised/30 p-4 text-center">
                              <p className="text-xs text-ui-t3">Upsells sunt disponibile doar pe planul <span className="font-semibold text-ui-green-fg">PRO</span>.</p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                </Fragment>
              );
            })}
          </ul>
        </UiCard>
      )}

      {/* Create own page */}
      {createOwnPage && (
        <UiModal
          title="Creează pagină proprie"
          size="md"
          onClose={() => setCreateOwnPage(null)}
          busy={creatingOwnPage}
          footer={
            <>
              <UiButton size="lg" className="sm:!h-[38px]" onClick={() => setCreateOwnPage(null)}>Anulează</UiButton>
              <UiButton type="submit" form="create-own-page-form" variant="primary" size="lg" className="sm:!h-[38px]" disabled={creatingOwnPage}>
                {creatingOwnPage ? "Se creează…" : "Creează și deschide editorul"}
              </UiButton>
            </>
          }
        >
          <form id="create-own-page-form" onSubmit={submitCreateOwnPage} className="space-y-4">
            <p className="text-sm text-ui-t2">
              Pagina pornește cu o structură scurtă, iar formularul de comandă e legat de acest landing page. O poți edita apoi în editor și rămâne ciornă până o publici.
            </p>
            {createOwnPageError && <UiBanner tone="error">{createOwnPageError}</UiBanner>}
            <UiField label="Titlu">
              <UiInput value={createOwnPage.title} onChange={(e) => setCreateOwnPage({ ...createOwnPage, title: e.target.value })} />
            </UiField>
            <UiField label="Domeniu">
              <UiSelect value={createOwnPage.domainId} onChange={(e) => setCreateOwnPage({ ...createOwnPage, domainId: e.target.value })} required>
                {usableDomains.map((d) => (
                  <option key={d.id} value={d.id}>{d.hostname}</option>
                ))}
              </UiSelect>
            </UiField>
            <UiField label="Slug (adresa /…)" hint="Litere mici, cifre și cratime. Adresa e unică pe domeniu.">
              <UiInput value={createOwnPage.slug} onChange={(e) => setCreateOwnPage({ ...createOwnPage, slug: e.target.value.toLowerCase() })} required />
            </UiField>
          </form>
        </UiModal>
      )}

      {/* Embed code */}
      {embedModalOpen && (
        <UiModal
          title={embedModalType === "form" ? "Cod embed pentru formular" : "Cod embed pentru post-purchase"}
          size="xl"
          onClose={() => setEmbedModalOpen(null)}
          footer={
            <>
              <UiButton size="lg" className="sm:!h-[38px]" onClick={() => setEmbedModalOpen(null)}>Închide</UiButton>
              <UiButton
                variant="primary"
                size="lg"
                className="sm:!h-[38px]"
                onClick={() => {
                  if (embedPage) copyToClipboard(getEmbedCode(embedPage.slug, embedModalType));
                }}
              >
                Copiază cod
              </UiButton>
            </>
          }
        >
          <p className="mb-4 text-sm text-ui-t2">
            {embedModalType === "form"
              ? "Copiază acest cod și inserează-l în pagina ta de vânzare pentru a afișa formularul. Iframe-ul se va adapta automat la înălțimea conținutului."
              : "Copiază acest cod și inserează-l în pagina de thank you. Script-ul va afișa automat oferta de post-purchase sau mesajul de confirmare, în funcție de statusul comenzii."}
          </p>
          <div className="rounded-xl border border-ui-line bg-ui-bg p-4">
            <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs text-ui-t2"><code>{getEmbedCode(embedPage?.slug || "", embedModalType)}</code></pre>
          </div>
        </UiModal>
      )}

      {/* Delete landing page */}
      {deleteModalOpen && (
        <UiConfirmDialog
          title="Confirmă ștergerea"
          message="Ești sigur că vrei să ștergi acest landing page? Această acțiune nu poate fi anulată."
          confirmLabel={isDeleting ? "Se șterge..." : "Șterge"}
          tone="red"
          icon={<Trash2 className="h-5 w-5" />}
          onConfirm={() => { if (!isDeleting) handleDelete(); }}
          onCancel={() => { if (!isDeleting) setDeleteModalOpen(null); }}
        />
      )}

      {/* Edit upsell */}
      {editUpsellModal && (
        <UiModal
          title="Editează Upsell"
          size="xl"
          onClose={() => setEditUpsellModal(null)}
          busy={isEditingUpsell}
          footer={
            <>
              <UiButton size="lg" className="sm:!h-[38px]" onClick={() => setEditUpsellModal(null)} disabled={isEditingUpsell}>Anulează</UiButton>
              <UiButton type="submit" form="edit-upsell-form" variant="primary" size="lg" className="sm:!h-[38px]" disabled={isEditingUpsell}>
                {isEditingUpsell ? "Se salvează..." : "Salvează"}
              </UiButton>
            </>
          }
        >
          <form id="edit-upsell-form" onSubmit={handleUpdateUpsell} className="space-y-4">
            <UiField label="Produs *">
              <UiSelect value={editUpsellModal.product_id} onChange={(e) => setEditUpsellModal({ ...editUpsellModal, product_id: e.target.value })} required>
                <option value="">Selectează produs</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} {product.sku && `(${product.sku})`}
                  </option>
                ))}
              </UiSelect>
            </UiField>

            <UiField label="Titlu *">
              <UiInput type="text" value={editUpsellModal.title} onChange={(e) => setEditUpsellModal({ ...editUpsellModal, title: e.target.value })} required />
            </UiField>

            {editUpsellModal.type === "postsale" && (
              <UiField label="Descriere">
                <UiTextarea value={editUpsellModal.description || ""} onChange={(e) => setEditUpsellModal({ ...editUpsellModal, description: e.target.value })} rows={3} />
              </UiField>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <UiField label="Cantitate *">
                <UiInput type="number" min="1" value={editUpsellModal.quantity} onChange={(e) => setEditUpsellModal({ ...editUpsellModal, quantity: parseInt(e.target.value) })} required />
              </UiField>
              <UiField label="SRP ofertă (RON) *" hint="Se afișează tăiat, așa cum îl scrii: nu se înmulțește cu cantitatea.">
                <UiInput type="number" step="0.01" min="0" value={editUpsellModal.srp} onChange={(e) => setEditUpsellModal({ ...editUpsellModal, srp: parseFloat(e.target.value) })} required />
              </UiField>
              <UiField label="Preț pe bucată (RON) *" hint="Clientul plătește prețul pe bucată × cantitatea.">
                <UiInput
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={editUpsellFree && editUpsellModal.type === "presale"}
                  value={Number.isNaN(editUpsellModal.price) ? "" : editUpsellModal.price}
                  onChange={(e) => setEditUpsellModal({ ...editUpsellModal, price: parseFloat(e.target.value) })}
                  required
                />
              </UiField>
            </div>
            {editUpsellModal.type === "presale" && (
              <UiSwitch
                checked={editUpsellFree}
                onChange={(checked) => {
                  setEditUpsellFree(checked);
                  if (checked) setEditUpsellModal({ ...editUpsellModal, price: 0 });
                }}
              >
                Ofertă gratuită (se afișează GRATIS)
              </UiSwitch>
            )}

            <div>
              <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">URL Media</div>
              <div className="classic-skin">
                <ImageUploadInput
                  value={editUpsellModal.media_url || ""}
                  onChange={(url) => setEditUpsellModal({ ...editUpsellModal, media_url: url })}
                  uploadContext={`upsells/${editUpsellModal.landing_page_id}`}
                  maxWidth={editUpsellModal.type === "postsale" ? 800 : 400}
                  maxHeight={editUpsellModal.type === "postsale" ? 800 : 400}
                  quality={0.7}
                />
              </div>
              <p className="mt-[5px] text-xs text-ui-t3">
                {editUpsellModal.type === "postsale"
                  ? "Se afișează întreagă (fără tăiere), la ~370 px lățime pe telefon. Recomandat 1:1 sau 4:3, minim 740 px lățime. Se redimensionează automat la maxim 800 px."
                  : "Miniatură mică, se redimensionează automat la maxim 400 px. Recomandat 1:1."}
              </p>
            </div>

            <div>
              <div className="mb-1 text-[12.5px] font-semibold text-ui-t2">Status</div>
              <UiSwitch checked={editUpsellModal.active} onChange={(checked) => setEditUpsellModal({ ...editUpsellModal, active: checked })}>
                Activ
              </UiSwitch>
            </div>
          </form>
        </UiModal>
      )}

      {/* Delete upsell */}
      {deleteUpsellModal && (
        <UiConfirmDialog
          title="Confirmă ștergerea"
          message={
            <>
              <p>Ești sigur că vrei să ștergi upsell-ul <strong className="text-ui-t1">{deleteUpsellModal.title}</strong>?</p>
              <p className="mt-1 text-ui-t3">Această acțiune nu poate fi anulată.</p>
            </>
          }
          confirmLabel={isDeletingUpsell ? "Se șterge..." : "Șterge"}
          tone="red"
          icon={<Trash2 className="h-5 w-5" />}
          onConfirm={() => { if (!isDeletingUpsell) handleDeleteUpsell(); }}
          onCancel={() => { if (!isDeletingUpsell) setDeleteUpsellModal(null); }}
        />
      )}

      {/* Sales analysis (classic component, shown with the new colors) */}
      {salesModal && (
        <div className="classic-skin">
          <SalesAnalysisModal pageId={salesModal.pageId} pageName={salesModal.pageName} onClose={() => setSalesModal(null)} />
        </div>
      )}

      {/* Copy upsell */}
      {copyUpsellModal && (
        <UiModal
          title={`Copiază ${copyUpsellModal.type === "presale" ? "presale" : "postsale"} upsell`}
          subtitle={<>Copiază <strong className="text-ui-t1">{copyUpsellModal.title}</strong> în alte landing pages</>}
          onClose={() => { setCopyUpsellModal(null); setSelectedCopyTargets([]); }}
          busy={isCopyingUpsell}
          footer={
            <>
              <UiButton size="lg" className="sm:!h-[38px]" onClick={() => { setCopyUpsellModal(null); setSelectedCopyTargets([]); }} disabled={isCopyingUpsell}>Anulează</UiButton>
              <UiButton variant="primary" size="lg" className="sm:!h-[38px]" onClick={handleCopyUpsell} disabled={isCopyingUpsell || selectedCopyTargets.length === 0}>
                {isCopyingUpsell ? "Se copiază..." : `Copiază în ${selectedCopyTargets.length} LP${selectedCopyTargets.length !== 1 ? "s" : ""}`}
              </UiButton>
            </>
          }
        >
          {(() => {
            const otherPages = landingPages.filter((lp) => lp.id !== copyUpsellModal.landing_page_id);
            if (otherPages.length === 0) {
              return <p className="text-sm italic text-ui-t3">Nu există alte landing pages disponibile</p>;
            }
            return (
              <div className="space-y-1.5">
                {otherPages.map((lp) => {
                  const checked = selectedCopyTargets.includes(lp.id);
                  return (
                    <label key={lp.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition-colors ${checked ? "border-ui-accent bg-ui-accent-bg" : "border-ui-line bg-ui-surface hover:bg-ui-raised"}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedCopyTargets((prev) => [...prev, lp.id]);
                          } else {
                            setSelectedCopyTargets((prev) => prev.filter((id) => id !== lp.id));
                          }
                        }}
                        className="h-4 w-4 accent-[var(--ui-accent)]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-ui-t1">{lp.name}</p>
                        <p className="truncate text-xs text-ui-t3">{lp.slug}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            );
          })()}
        </UiModal>
      )}
    </div>
  );
}
