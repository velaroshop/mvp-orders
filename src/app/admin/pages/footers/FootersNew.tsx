"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { resetFooters } from "@/lib/footer-library-client";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";

interface FooterRow {
  id: string;
  name: string;
  is_default: boolean;
  usage: number;
  updated_at: string;
}

export default function FootersNew() {
  const router = useRouter();
  const [footers, setFooters] = useState<FooterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/page-footers");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(res.status === 403 ? "Această secțiune e doar pentru superadmin." : data.error || "Nu am putut încărca footerele.");
    } else {
      setFooters(data.footers ?? []);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function create(footerName: string, duplicateFrom?: string) {
    setCreating(true);
    setError(null);
    const res = await fetch("/api/page-footers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: footerName, duplicateFrom }),
    });
    const data = await res.json().catch(() => ({}));
    setCreating(false);
    if (!res.ok) {
      setError(data.error || "Nu am putut crea footerul.");
      return;
    }
    resetFooters();
    router.push(`/admin/pages/footers/${data.footer.id}`);
  }

  async function duplicate(footer: FooterRow) {
    const input = window.prompt("Numele copiei:", `${footer.name} (copie)`);
    if (input && input.trim()) await create(input.trim(), footer.id);
  }

  async function remove(footer: FooterRow) {
    const used = footer.usage > 0 ? ` Este folosit pe ${footer.usage} ${footer.usage === 1 ? "pagină" : "pagini"}, care trec pe footerul implicit.` : "";
    const note = footer.is_default ? " Fiind implicit, cel mai vechi footer rămas devine implicit." : "";
    if (!window.confirm(`Ștergi footerul „${footer.name}”?${used}${note} Nu se poate anula.`)) return;
    const res = await fetch(`/api/page-footers/${footer.id}`, { method: "DELETE" });
    if (res.ok) {
      resetFooters();
      load();
    } else {
      setError("Nu am putut șterge footerul.");
    }
  }

  const link = "inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] font-semibold hover:bg-ui-raised";

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <Link href="/admin/pages" className="text-[13px] text-ui-t3 hover:text-ui-t1">← Pagini proprii</Link>
        <h1 className="mt-1 text-[22px] font-bold text-ui-t1">Footere</h1>
        <p className="mt-0.5 text-sm text-ui-t3">
          Footerele paginilor proprii se fac o singură dată aici și se aleg din editor, cu blocul „Footer comun”. Footerul implicit se folosește când pagina nu alege altul.
        </p>
      </div>

      {error && <UiBanner tone="error">{error}</UiBanner>}

      <UiCard className="p-4 sm:p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) create(name.trim());
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <UiField label="Nume footer nou" className="w-full sm:w-72">
            <UiInput value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="REDUXIO" required />
          </UiField>
          <UiButton type="submit" variant="primary" size="lg" className="sm:!h-[42px]" disabled={creating}>
            {creating ? "Se creează…" : "Creează footer"}
          </UiButton>
        </form>
      </UiCard>

      <UiCard className="overflow-hidden">
        {loading ? (
          <p className="p-6 text-center text-sm text-ui-t3">Se încarcă…</p>
        ) : footers.length === 0 ? (
          <p className="p-6 text-center text-sm text-ui-t3">Nu ai încă niciun footer. Primul creat devine footerul implicit.</p>
        ) : (
          <ul className="divide-y divide-ui-line">
            {footers.map((footer) => (
              <li key={footer.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
                <div className="flex min-w-0 flex-1 basis-48 items-center gap-2">
                  <span className="truncate font-semibold text-ui-t1">{footer.name}</span>
                  {footer.is_default && <UiBadge tone="green">Implicit</UiBadge>}
                </div>
                <span className="text-[13px] text-ui-t3">{footer.usage === 0 ? "—" : `${footer.usage} ${footer.usage === 1 ? "pagină" : "pagini"}`}</span>
                <div className="ml-auto flex items-center gap-1">
                  <Link href={`/admin/pages/footers/${footer.id}`} className={`${link} text-ui-accent-fg`}>Editează</Link>
                  <button type="button" onClick={() => duplicate(footer)} className={`${link} text-ui-t2`}>Duplică</button>
                  <button type="button" onClick={() => remove(footer)} className={`${link} text-ui-red-fg`}>Șterge</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </UiCard>
    </div>
  );
}
