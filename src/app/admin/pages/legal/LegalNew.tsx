"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";

interface LegalRow {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "published";
  updated_at: string;
}

export default function LegalNew() {
  const router = useRouter();
  const [pages, setPages] = useState<LegalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [creating, setCreating] = useState(false);
  const [hasDomain, setHasDomain] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/legal-pages");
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
      .then((data) => setHasDomain((data.domains ?? []).some((d: { status: string }) => d.status === "verified" || d.status === "active")))
      .catch(() => setHasDomain(null));
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    const res = await fetch("/api/legal-pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, title }),
    });
    const data = await res.json().catch(() => ({}));
    setCreating(false);
    if (!res.ok) {
      setError(data.error || "Nu am putut crea pagina.");
      return;
    }
    router.push(`/admin/pages/legal/${data.page.id}`);
  }

  async function remove(page: LegalRow) {
    if (!window.confirm(`Ștergi pagina „${page.title}” (/${page.slug})? Nu se poate anula.`)) return;
    const res = await fetch(`/api/legal-pages/${page.id}`, { method: "DELETE" });
    if (res.ok) setPages((prev) => prev.filter((p) => p.id !== page.id));
    else setError("Nu am putut șterge pagina.");
  }

  const link = "inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] font-semibold hover:bg-ui-raised";

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <Link href="/admin/pages" className="text-[13px] text-ui-t3 hover:text-ui-t1">← Pagini proprii</Link>
        <h1 className="mt-1 text-[22px] font-bold text-ui-t1">Pagini legale</h1>
        <p className="mt-0.5 text-sm text-ui-t3">
          Termeni, confidențialitate, retur. Se scriu o singură dată și se afișează la <code className="text-ui-t2">/slug</code> pe toate domeniile organizației. Footerele pot trimite la ele cu adrese relative, de exemplu <code className="text-ui-t2">/termeni-si-conditii</code>.
        </p>
      </div>

      {error && <UiBanner tone="error">{error}</UiBanner>}

      {hasDomain === false && (
        <UiBanner tone="warning">
          <strong>Pasul 1: adaugă un domeniu.</strong> Paginile legale se afișează pe domeniile tale verificate. Până atunci nu poți crea pagini.{" "}
          <Link href="/admin/pages/domains" className="font-semibold underline">Deschide domeniile →</Link>
        </UiBanner>
      )}

      <UiCard className={`p-4 sm:p-5 ${hasDomain === false ? "pointer-events-none opacity-50" : ""}`}>
        <form onSubmit={create} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
          <UiField label="Titlu">
            <UiInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Termeni și condiții" />
          </UiField>
          <UiField label="Slug (adresa /…)">
            <UiInput value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} placeholder="termeni-si-conditii" required />
          </UiField>
          <UiButton type="submit" variant="primary" size="lg" className="sm:!h-[42px]" disabled={creating || hasDomain === false}>
            {creating ? "Se creează…" : "Creează pagină legală"}
          </UiButton>
        </form>
      </UiCard>

      <UiCard className="overflow-hidden">
        {loading ? (
          <p className="p-6 text-center text-sm text-ui-t3">Se încarcă…</p>
        ) : pages.length === 0 ? (
          <p className="p-6 text-center text-sm text-ui-t3">Nu ai încă nicio pagină legală.</p>
        ) : (
          <ul className="divide-y divide-ui-line">
            {pages.map((page) => (
              <li key={page.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="truncate font-semibold text-ui-t1">{page.title || page.slug}</div>
                  <div className="text-xs text-ui-t3">/{page.slug}</div>
                </div>
                <UiBadge tone={page.status === "published" ? "green" : "gray"} dot>{page.status === "published" ? "Publicat" : "Ciornă"}</UiBadge>
                <span className="text-xs text-ui-t3">{new Date(page.updated_at).toLocaleString("ro-RO")}</span>
                <div className="ml-auto flex items-center gap-1">
                  <Link href={`/admin/pages/legal/${page.id}`} className={`${link} text-ui-accent-fg`}>Editează</Link>
                  <button type="button" onClick={() => remove(page)} className={`${link} text-ui-red-fg`}>Șterge</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </UiCard>
    </div>
  );
}
