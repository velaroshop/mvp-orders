"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChartColumn, Copy, ExternalLink, FileText, Globe, Pencil, Trash2, PanelBottom, PartyPopper } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiTypedConfirmDialog from "@/components/ui-new/TypedConfirm";

interface PageRow {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "published";
  domain_id: string | null;
  updated_at: string;
}

const iconBtn = "inline-flex h-9 w-9 items-center justify-center rounded-lg text-ui-t2 transition-colors hover:bg-ui-raised hover:text-ui-t1 focus-visible:outline-2 focus-visible:outline-ui-accent";

export default function OwnPagesNew() {
  const router = useRouter();
  const [pages, setPages] = useState<PageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [domains, setDomains] = useState<{ id: string; hostname: string }[]>([]);
  const [domainsLoaded, setDomainsLoaded] = useState(false);
  const [domainId, setDomainId] = useState("");
  const [deleting, setDeleting] = useState<PageRow | null>(null);
  const [deleteWord, setDeleteWord] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const domainNames = Object.fromEntries(domains.map((d) => [d.id, d.hostname]));

  const load = useCallback(async () => {
    const res = await fetch("/api/own-pages");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(res.status === 403 ? "Această secțiune e doar pentru superadmin." : data.error || "Nu am putut încărca paginile.");
    } else {
      setPages(data.pages ?? []);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    fetch("/api/domains")
      .then((res) => (res.ok ? res.json() : { domains: [] }))
      .then((data) => {
        const usable = (data.domains ?? []).filter((d: { status: string }) => d.status === "verified" || d.status === "active");
        setDomains(usable);
        setDomainId((current) => current || usable[0]?.id || "");
      })
      .catch(() => {})
      .finally(() => setDomainsLoaded(true));
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    const res = await fetch("/api/own-pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, title, domainId }),
    });
    const data = await res.json().catch(() => ({}));
    setCreating(false);
    if (!res.ok) {
      setError(data.error || "Nu am putut crea pagina.");
      return;
    }
    router.push(`/admin/pages/${data.page.id}`);
  }

  async function duplicate(page: PageRow) {
    const targetDomain = page.domain_id && domainNames[page.domain_id] ? page.domain_id : domains[0]?.id;
    if (!targetDomain) {
      setError("Mai întâi adaugă și verifică un domeniu.");
      return;
    }
    const input = window.prompt(`Slug pentru copie (adresa ${domainNames[targetDomain]}/…):`, `${page.slug}-2`);
    if (!input) return;
    const res = await fetch("/api/own-pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: input.trim().toLowerCase(), title: `${page.title || page.slug} (copie)`, duplicateFrom: page.id, domainId: targetDomain }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Nu am putut duplica pagina.");
      return;
    }
    router.push(`/admin/pages/${data.page.id}`);
  }

  async function confirmRemove() {
    if (!deleting || deleteWord.trim().toUpperCase() !== "STERGE") return;
    setDeleteBusy(true);
    const res = await fetch(`/api/own-pages/${deleting.id}`, { method: "DELETE" });
    setDeleteBusy(false);
    if (res.ok) setPages((prev) => prev.filter((p) => p.id !== deleting.id));
    else setError("Nu am putut șterge pagina.");
    setDeleting(null);
    setDeleteWord("");
  }

  function closeDelete() {
    if (deleteBusy) return;
    setDeleting(null);
    setDeleteWord("");
  }

  const dateFmt = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const shortcuts = [
    { href: "/admin/pages/domains", icon: Globe, title: "Domenii", text: "Domeniile pe care se afișează paginile, cu verificarea proprietății.", cta: "Deschide domeniile" },
    { href: "/admin/pages/legal", icon: FileText, title: "Pagini legale", text: "Termeni, confidențialitate, retur: se scriu o dată și apar pe toate domeniile organizației.", cta: "Deschide paginile legale" },
    { href: "/admin/pages/footers", icon: PanelBottom, title: "Footere", text: "Se fac o singură dată și se aleg pe fiecare pagină, cu blocul „Footer comun”.", cta: "Deschide footerele" },
    { href: "/admin/pages/thank-you", icon: PartyPopper, title: "Pagina de mulțumire", text: "O singură pagină, la /thank-you, folosită după orice comandă de pe paginile proprii.", cta: "Editează pagina de mulțumire" },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold text-ui-t1">Pagini proprii</h1>
          <p className="mt-0.5 text-sm text-ui-t3">Pagini de vânzare construite din blocuri, servite pe domeniile tale verificate. Doar pentru superadmin.</p>
        </div>
        <Link href="/admin/pages/stats" className="inline-flex h-9 items-center gap-2 rounded-[9px] bg-ui-raised px-3.5 text-[13px] font-semibold text-ui-t1 hover:bg-ui-line">
          <ChartColumn className="h-4 w-4" aria-hidden="true" />
          Statistici (vizite, formular, comenzi)
        </Link>
      </div>

      {error && <UiBanner tone="error">{error}</UiBanner>}

      {domainsLoaded && domains.length === 0 && (
        <UiBanner tone="warning">
          <strong>Pasul 1: adaugă un domeniu.</strong> Paginile se creează și se afișează doar pe un domeniu verificat și conectat. Până atunci nu poți crea pagini.{" "}
          <Link href="/admin/pages/domains" className="font-semibold underline">Deschide domeniile →</Link>
        </UiBanner>
      )}

      <UiCard className={`p-4 sm:p-5 ${domains.length === 0 ? "pointer-events-none opacity-50" : ""}`}>
        <form onSubmit={create} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
          <UiField label="Domeniu">
            <UiSelect value={domainId} onChange={(e) => setDomainId(e.target.value)} required>
              {domains.map((d) => (
                <option key={d.id} value={d.id}>{d.hostname}</option>
              ))}
            </UiSelect>
          </UiField>
          <UiField label="Titlu">
            <UiInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="SlimGel" />
          </UiField>
          <UiField label="Slug (adresa /…)">
            <UiInput value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} placeholder="slimgel-2" required />
          </UiField>
          <UiButton type="submit" variant="primary" size="lg" className="sm:!h-[42px]" disabled={creating || domains.length === 0}>
            {creating ? "Se creează…" : "Creează pagină"}
          </UiButton>
        </form>
      </UiCard>

      <UiCard className="overflow-hidden">
        {loading ? (
          <p className="p-6 text-center text-sm text-ui-t3">Se încarcă…</p>
        ) : pages.length === 0 ? (
          <p className="p-6 text-center text-sm text-ui-t3">Nu ai încă nicio pagină proprie.</p>
        ) : (
          <ul className="divide-y divide-ui-line">
            {pages.map((page) => {
              const host = page.domain_id ? domainNames[page.domain_id] : undefined;
              const url = host ? `https://${host}/${page.slug}` : null;
              const published = page.status === "published";
              return (
                <li key={page.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-ui-raised/50">
                  <div className="min-w-0 flex-1 basis-60">
                    <div className="truncate font-semibold text-ui-t1">{page.title || page.slug}</div>
                    <div className="mt-0.5 truncate text-xs text-ui-t3">
                      {url ? (
                        <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-ui-t1 hover:underline">{host}/{page.slug}</a>
                      ) : (
                        <span className="text-ui-amber-fg">fără domeniu: nu se afișează nicăieri ({page.slug})</span>
                      )}
                    </div>
                  </div>
                  <UiBadge tone={published ? "green" : "gray"} dot>{published ? "Publicat" : "Ciornă"}</UiBadge>
                  <span className="whitespace-nowrap text-xs text-ui-t3">{dateFmt.format(new Date(page.updated_at))}</span>
                  <div className="ml-auto flex items-center gap-0.5">
                    {url && published ? (
                      <a href={url} target="_blank" rel="noopener noreferrer" title="Vizualizează pagina" aria-label="Vizualizează pagina" className={iconBtn}>
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : (
                      <span title={url ? "Publică întâi pagina" : "Pagina nu are domeniu"} className={`${iconBtn} cursor-not-allowed opacity-40 hover:bg-transparent`}>
                        <ExternalLink className="h-4 w-4" />
                      </span>
                    )}
                    <Link href={`/admin/pages/${page.id}`} title="Editează" aria-label="Editează" className={iconBtn}>
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button type="button" onClick={() => duplicate(page)} title="Duplică" aria-label="Duplică" className={iconBtn}>
                      <Copy className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => { setDeleting(page); setDeleteWord(""); }} title="Șterge" aria-label="Șterge" className={`${iconBtn} !text-ui-red-fg`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </UiCard>

      <div className="grid gap-3 sm:grid-cols-2">
        {shortcuts.map((s) => (
          <UiCard key={s.href} className="flex flex-col gap-2 p-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-ui-accent-bg text-ui-accent-fg" aria-hidden="true"><s.icon className="h-[18px] w-[18px]" /></span>
              <h2 className="text-[15px] font-bold text-ui-t1">{s.title}</h2>
            </div>
            <p className="flex-1 text-[13px] text-ui-t3">{s.text}</p>
            <Link href={s.href} className="inline-flex h-9 w-fit items-center rounded-[9px] bg-ui-raised px-3.5 text-[13px] font-semibold text-ui-t1 hover:bg-ui-line">{s.cta}</Link>
          </UiCard>
        ))}
      </div>

      {deleting && (
        <UiTypedConfirmDialog
          title={`Ștergi pagina „${deleting.title || deleting.slug}”?`}
          message="Nu se poate anula."
          word="STERGE"
          value={deleteWord}
          onChange={setDeleteWord}
          confirmLabel={deleteBusy ? "Se șterge…" : "Șterge definitiv"}
          busy={deleteBusy}
          onConfirm={confirmRemove}
          onCancel={closeDelete}
        />
      )}
    </div>
  );
}
