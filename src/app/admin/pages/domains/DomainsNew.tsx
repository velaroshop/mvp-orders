"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Copy, Check, Trash2 } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import type { ConnectionInfo, DomainRow, RedirectRow } from "./DomainsClassic";

const STATUS_LABEL = { pending: "Neverificat", verified: "Verificat", active: "Activ" } as const;
const STATUS_TONE = { pending: "amber", verified: "blue", active: "green" } as const;

const CODE_LABEL: Record<number, string> = { 301: "301 permanent", 302: "302 temporar", 307: "307 temporar", 308: "308 permanent" };

function CopyValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="min-w-0">
      <div className="mb-1 text-xs font-semibold text-ui-t3">{label}</div>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-lg border border-ui-line2 bg-ui-bg px-2.5 py-1.5 text-xs text-ui-t1">{value}</code>
        <UiButton
          size="sm"
          className="shrink-0"
          onClick={() => {
            navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? "Copiat" : "Copiază"}
        </UiButton>
      </div>
    </div>
  );
}

/** Where the bare address of the domain (comanda.firma.ro/) goes: usually the main site */
function RootRedirect({ domain, onSaved }: { domain: DomainRow; onSaved: (value: string | null) => void }) {
  const [value, setValue] = useState(domain.root_redirect ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | string>("idle");
  const dirty = value.trim() !== (domain.root_redirect ?? "");

  async function save() {
    setState("saving");
    const res = await fetch(`/api/domains/${domain.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rootRedirect: value }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setState(data.error || "Nu am putut salva.");
      return;
    }
    onSaved(data.rootRedirect ?? null);
    setValue(data.rootRedirect ?? "");
    setState("saved");
  }

  return (
    <div className="border-t border-ui-line pt-4">
      <UiField
        label={<>Adresa de bază a domeniului ({domain.hostname}/) trimite la</>}
        hint={<>Aici ajung și adresele care nu există sau nu sunt publicate. Gol = 404. Paginile se află la {domain.hostname}/numele-paginii.</>}
        htmlFor={`root-${domain.id}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <UiInput
            id={`root-${domain.id}`}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setState("idle");
            }}
            placeholder="https://reduxio.ro"
            className="max-w-sm"
          />
          <UiButton onClick={save} disabled={!dirty || state === "saving"}>Salvează</UiButton>
          {state === "saved" && <span className="text-xs text-ui-green-fg">Salvat</span>}
          {state !== "idle" && state !== "saving" && state !== "saved" && <span className="text-xs text-ui-red-fg">{state}</span>}
        </div>
      </UiField>
    </div>
  );
}

/** Browser tab icon of the domain: one square image, used by every page served on it */
function FaviconField({ domain, onChange }: { domain: DomainRow; onChange: (url: string | null) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`/api/domains/${domain.id}/favicon`, { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Încărcarea a eșuat");
      return;
    }
    onChange(data.faviconUrl);
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/domains/${domain.id}/favicon`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) onChange(null);
    else setError("Nu am putut șterge pictograma.");
  }

  return (
    <div className="border-t border-ui-line pt-4">
      <div className="mb-2 text-[12.5px] font-semibold text-ui-t2">Pictogramă (favicon): apare în fila browserului pe toate paginile acestui domeniu</div>
      <div className="flex flex-wrap items-center gap-3">
        {domain.favicon_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={domain.favicon_url} alt="" className="h-9 w-9 rounded-lg border border-ui-line2 bg-white object-contain" />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-dashed border-ui-line2 text-xs text-ui-t3">—</span>
        )}
        <UiButton onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? "Se încarcă…" : domain.favicon_url ? "Schimbă" : "Încarcă"}
        </UiButton>
        {domain.favicon_url && (
          <UiButton variant="ghost" onClick={remove} disabled={busy} className="!text-ui-red-fg">Șterge</UiButton>
        )}
        {error && <span className="text-xs text-ui-red-fg">{error}</span>}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
      <p className="mt-2 text-xs text-ui-t3">Imagine pătrată (PNG, JPG, WebP sau SVG), minim 64×64 px, recomandat 192×192 sau mai mare. Fără pictogramă nu se afișează nimic în fila browserului.</p>
    </div>
  );
}

/** Old address -> new address rules of a domain (for example when a site moves here from another platform) */
function RedirectsPanel({ domain }: { domain: DomainRow }) {
  const [open, setOpen] = useState(false);
  const [rules, setRules] = useState<RedirectRow[] | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [code, setCode] = useState(302);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/domains/${domain.id}/redirects`);
    const data = await res.json().catch(() => ({}));
    if (res.ok) setRules(data.redirects ?? []);
    else setError(data.error || "Nu am putut încărca redirecturile.");
  }, [domain.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open && rules === null) load();
  }, [open, rules, load]);

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/domains/${domain.id}/redirects`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Nu am putut salva.");
      return false;
    }
    await load();
    return true;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await post({ from_path: from, to_url: to, status_code: code })) {
      setFrom("");
      setTo("");
    }
  }

  async function remove(rule: RedirectRow) {
    const res = await fetch(`/api/domains/${domain.id}/redirects/${rule.id}`, { method: "DELETE" });
    if (res.ok) setRules((prev) => (prev ?? []).filter((r) => r.id !== rule.id));
    else setError("Nu am putut șterge regula.");
  }

  async function changeCode(rule: RedirectRow, next: number) {
    const res = await fetch(`/api/domains/${domain.id}/redirects/${rule.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status_code: next }) });
    if (res.ok) setRules((prev) => (prev ?? []).map((r) => (r.id === rule.id ? { ...r, status_code: next } : r)));
    else setError("Nu am putut schimba tipul.");
  }

  return (
    <div className="border-t border-ui-line pt-4">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-1.5 text-sm font-semibold text-ui-t1 hover:text-ui-accent-fg">
        <ChevronRight className={`h-4 w-4 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden="true" />
        Redirecturi{rules ? ` (${rules.length})` : ""}
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-ui-t3">
            Trimit adresele vechi spre cele noi, pe {domain.hostname}. Se aplică în maximum un minut. <code className="text-ui-t2">{"*"}</code> la final prinde tot ce urmează (<code className="text-ui-t2">{"/products/*"}</code> → <code className="text-ui-t2">{"/*"}</code>); regula exactă are prioritate. Parametrii din adresă (fbclid, utm) se păstrează.
            &bdquo;Temporar&rdquo; (302) e prudent până verifici; trece apoi pe &bdquo;permanent&rdquo; (301).
          </p>
          {error && <UiBanner tone="error">{error}</UiBanner>}

          <form onSubmit={add} className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto]">
            <UiField label="Adresa veche">
              <UiInput value={from} onChange={(e) => setFrom(e.target.value)} required placeholder="/products/slimgel sau /pages/*" />
            </UiField>
            <UiField label="Adresa nouă">
              <UiInput value={to} onChange={(e) => setTo(e.target.value)} required placeholder="/slimgel, /* sau https://…" />
            </UiField>
            <UiField label="Tip">
              <UiSelect value={code} onChange={(e) => setCode(Number(e.target.value))}>
                {[302, 301, 307, 308].map((c) => (
                  <option key={c} value={c}>{CODE_LABEL[c]}</option>
                ))}
              </UiSelect>
            </UiField>
            <UiButton type="submit" variant="primary" size="lg" className="sm:!h-[42px]" disabled={busy}>Adaugă</UiButton>
            <UiButton className="sm:col-span-2 lg:col-span-4 lg:justify-self-start" disabled={busy} onClick={() => post({ preset: "shopify" })}>
              Adaugă redirecturile Shopify uzuale
            </UiButton>
          </form>

          {rules === null ? (
            <p className="text-xs text-ui-t3">Se încarcă…</p>
          ) : rules.length === 0 ? (
            <p className="text-xs text-ui-t3">Nu există redirecturi pe acest domeniu.</p>
          ) : (
            <ul className="divide-y divide-ui-line rounded-xl border border-ui-line">
              {rules.map((rule) => (
                <li key={rule.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 text-xs">
                  <span className="min-w-0 flex-1 basis-40 break-all font-mono text-ui-t1">{rule.from_path}</span>
                  <span className="min-w-0 flex-1 basis-40 truncate font-mono text-ui-t2" title={rule.to_url}>{rule.to_url}</span>
                  <UiSelect value={rule.status_code} onChange={(e) => changeCode(rule, Number(e.target.value))} aria-label={`Tip redirect pentru ${rule.from_path}`} className="!h-8 !w-auto !text-xs">
                    {[301, 302, 307, 308].map((c) => (
                      <option key={c} value={c}>{CODE_LABEL[c]}</option>
                    ))}
                  </UiSelect>
                  <button type="button" onClick={() => remove(rule)} className="font-semibold text-ui-red-fg hover:underline">Șterge</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function DomainsNew() {
  const [domains, setDomains] = useState<DomainRow[]>([]);
  const [limit, setLimit] = useState(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hostname, setHostname] = useState("");
  const [adding, setAdding] = useState(false);
  const [checking, setChecking] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [connections, setConnections] = useState<Record<string, ConnectionInfo>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/domains");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(res.status === 403 ? "Această secțiune e doar pentru superadmin." : data.error || "Nu am putut încărca domeniile.");
    } else {
      setDomains(data.domains ?? []);
      setLimit(data.limit ?? 5);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    const res = await fetch("/api/domains", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hostname }) });
    const data = await res.json().catch(() => ({}));
    setAdding(false);
    if (!res.ok) {
      setError(data.error || "Nu am putut adăuga domeniul.");
      return;
    }
    setHostname("");
    setDomains((prev) => [...prev, data.domain]);
  }

  async function verify(domain: DomainRow) {
    setChecking(domain.id);
    setMessages((m) => ({ ...m, [domain.id]: "" }));
    const res = await fetch(`/api/domains/${domain.id}/verify`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setChecking(null);
    if (data.verified) {
      setDomains((prev) => prev.map((d) => (d.id === domain.id ? { ...d, status: data.status ?? "verified" } : d)));
    } else {
      setMessages((m) => ({ ...m, [domain.id]: data.message || data.error || "Nu am putut verifica domeniul." }));
    }
  }

  // Connected but not active yet: read the current state (and the DNS record to create) when the page opens
  useEffect(() => {
    domains
      .filter((d) => d.vercel_added && d.status === "verified" && !connections[d.id])
      .forEach((d) => {
        fetch(`/api/domains/${d.id}/status`, { method: "POST" })
          .then((res) => res.json())
          .then((data) => {
            if (data.error) return;
            setConnections((c) => ({ ...c, [d.id]: { dns: data.dns ?? null, vercelChallenge: data.vercelChallenge ?? null } }));
            if (data.active) setDomains((prev) => prev.map((x) => (x.id === d.id ? { ...x, status: "active" } : x)));
          })
          .catch(() => {});
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domains]);

  async function connect(domain: DomainRow) {
    setBusy(domain.id);
    setMessages((m) => ({ ...m, [domain.id]: "" }));
    const res = await fetch(`/api/domains/${domain.id}/connect`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setMessages((m) => ({ ...m, [domain.id]: data.error || "Nu am putut conecta domeniul." }));
      return;
    }
    setDomains((prev) => prev.map((d) => (d.id === domain.id ? { ...d, vercel_added: true } : d)));
    setConnections((c) => ({ ...c, [domain.id]: { dns: data.dns ?? null, vercelChallenge: data.vercelChallenge ?? null } }));
  }

  async function checkConnection(domain: DomainRow) {
    setBusy(domain.id);
    setMessages((m) => ({ ...m, [domain.id]: "" }));
    const res = await fetch(`/api/domains/${domain.id}/status`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setMessages((m) => ({ ...m, [domain.id]: data.error || "Nu am putut verifica conexiunea." }));
      return;
    }
    setConnections((c) => ({ ...c, [domain.id]: { dns: data.dns ?? null, vercelChallenge: data.vercelChallenge ?? null } }));
    if (data.active) setDomains((prev) => prev.map((d) => (d.id === domain.id ? { ...d, status: "active" } : d)));
    else setMessages((m) => ({ ...m, [domain.id]: "Încă nu e gata: DNS-ul nu arată spre server sau certificatul SSL nu s-a emis. Poate dura de la câteva minute la câteva ore." }));
  }

  async function remove(domain: DomainRow) {
    const usable = domains.filter((d) => d.status !== "pending");
    const isLast = domain.status !== "pending" && usable.length === 1;
    const parts = [`Ștergi domeniul ${domain.hostname}?`];
    if (domain.pages_total > 0) {
      parts.push(
        `${domain.pages_total} ${domain.pages_total === 1 ? "pagină folosește" : "pagini folosesc"} acest domeniu${domain.pages_published > 0 ? ` (${domain.pages_published} publicate)` : ""}. Ele rămân, dar fără domeniu, deci nu se vor mai afișa nicăieri până le alegi alt domeniu din editor.`,
      );
    }
    if (isLast) {
      parts.push("E singurul tău domeniu verificat: după ștergere nu vei mai putea crea sau publica pagini până nu adaugi altul. Paginile legale nu se vor mai afișa nicăieri.");
    }
    if (domain.status !== "pending") {
      parts.push(`Șterge și recordul CNAME al lui ${domain.hostname} din DNS (la furnizorul tău DNS), ca să nu rămână îndreptat spre server.`);
    }
    parts.push("Nu se poate anula.");
    if (!window.confirm(parts.join("\n\n"))) return;
    const res = await fetch(`/api/domains/${domain.id}`, { method: "DELETE" });
    if (res.ok) setDomains((prev) => prev.filter((d) => d.id !== domain.id));
    else setError("Nu am putut șterge domeniul.");
  }

  const stepNote = "text-sm text-ui-t2";

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <Link href="/admin/pages" className="text-[13px] text-ui-t3 hover:text-ui-t1">← Pagini proprii</Link>
        <h1 className="mt-1 text-[22px] font-bold text-ui-t1">Domenii</h1>
        <p className="mt-0.5 text-sm text-ui-t3">
          Paginile proprii se vor afișa pe domeniile tale, de exemplu <code className="text-ui-t2">comanda.firma.ro/pagina</code>. Mai întâi dovedești că domeniul e al tău, cu un record TXT în DNS. Poți adăuga cel mult {limit} domenii.
        </p>
      </div>

      {error && <UiBanner tone="error">{error}</UiBanner>}

      <UiCard className="p-4 sm:p-5">
        <form onSubmit={add} className="flex flex-wrap items-end gap-3">
          <UiField label="Domeniu sau subdomeniu" className="w-full sm:w-80">
            <UiInput value={hostname} onChange={(e) => setHostname(e.target.value)} placeholder="comanda.firma.ro" required />
          </UiField>
          <UiButton type="submit" variant="primary" size="lg" className="sm:!h-[42px]" disabled={adding || domains.length >= limit}>
            {adding ? "Se adaugă…" : "Adaugă domeniu"}
          </UiButton>
          <p className="basis-full text-xs text-ui-t3">
            Dacă domeniul are deja un site, folosește un subdomeniu (comanda.firma.ro), ca site-ul existent să nu fie afectat. Pentru un domeniu nou poți folosi direct domeniul.
          </p>
        </form>
      </UiCard>

      {loading ? (
        <p className="text-sm text-ui-t3">Se încarcă…</p>
      ) : domains.length === 0 ? (
        <UiCard className="p-6 text-center text-sm text-ui-t3">Nu ai încă niciun domeniu.</UiCard>
      ) : (
        <div className="space-y-4">
          {domains.map((domain) => (
            <UiCard key={domain.id} className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 break-all text-lg font-bold text-ui-t1">{domain.hostname}</span>
                <UiBadge tone={STATUS_TONE[domain.status]} dot>{STATUS_LABEL[domain.status]}</UiBadge>
                <UiButton variant="ghost" size="sm" className="ml-auto !text-ui-red-fg" onClick={() => remove(domain)}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Șterge
                </UiButton>
              </div>

              {domain.status === "pending" ? (
                <>
                  <p className={stepNote}>
                    Pasul 1: la furnizorul DNS al domeniului (unde l-ai cumpărat sau unde îi gestionezi DNS-ul), creează un record <strong className="text-ui-t1">TXT</strong> cu valorile de mai jos. Apoi apasă „Verifică”. DNS-ul se poate actualiza în câteva minute sau, rar, în câteva ore.
                  </p>
                  <CopyValue label="Nume (host) record TXT" value={domain.record.name} />
                  <CopyValue label="Valoare" value={domain.record.value} />
                  <p className="text-xs text-ui-t3">
                    Unii furnizori adaugă singuri domeniul principal la finalul numelui. În acest caz scrie numele fără el, de exemplu <code className="text-ui-t2">_velaro-verify.comanda</code> pentru <code className="text-ui-t2">comanda.firma.ro</code>.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <UiButton variant="primary" size="lg" className="sm:!h-[38px]" onClick={() => verify(domain)} disabled={checking === domain.id}>
                      {checking === domain.id ? "Se verifică…" : "Verifică"}
                    </UiButton>
                    {messages[domain.id] && <span className="text-sm text-ui-amber-fg">{messages[domain.id]}</span>}
                  </div>
                </>
              ) : domain.status === "active" ? (
                <div className="space-y-2">
                  <UiBanner tone="success">Domeniul este conectat și activ: DNS-ul arată spre server, iar certificatul SSL e emis.</UiBanner>
                  <button type="button" onClick={() => checkConnection(domain)} disabled={busy === domain.id} className="text-xs text-ui-t3 underline hover:text-ui-t1 disabled:opacity-50">
                    {busy === domain.id ? "Se verifică…" : "Reverifică conexiunea"}
                  </button>
                </div>
              ) : !domain.vercel_added ? (
                <div className="space-y-3">
                  <p className={stepNote}>Domeniul e verificat: ai dovedit că e al tău. Pasul 2: conectează-l la serverul care afișează paginile.</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <UiButton variant="primary" size="lg" className="sm:!h-[38px]" onClick={() => connect(domain)} disabled={busy === domain.id}>
                      {busy === domain.id ? "Se conectează…" : "Conectează la server"}
                    </UiButton>
                    {messages[domain.id] && <span className="text-sm text-ui-amber-fg">{messages[domain.id]}</span>}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className={stepNote}>Domeniul e adăugat la server. Pasul 3: DNS-ul trebuie să arate spre server, cu recordul de mai jos.</p>
                  {connections[domain.id]?.dns ? (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <CopyValue label="Tip" value={connections[domain.id].dns!.type} />
                      <CopyValue label="Nume (host)" value={connections[domain.id].dns!.name} />
                      <CopyValue label="Valoare" value={connections[domain.id].dns!.value} />
                    </div>
                  ) : (
                    <p className="text-xs text-ui-t3">Se încarcă recordul DNS recomandat…</p>
                  )}
                  {connections[domain.id]?.vercelChallenge && (
                    <div className="space-y-3 rounded-xl border border-ui-line2 p-3">
                      <p className="text-xs text-ui-t2">Serverul cere și o verificare suplimentară (domeniul a mai fost folosit în alt cont). Creează acest record, apoi apasă „Verifică conexiunea”:</p>
                      <CopyValue label={`Tip ${connections[domain.id].vercelChallenge!.type} · nume`} value={connections[domain.id].vercelChallenge!.domain} />
                      <CopyValue label="Valoare" value={connections[domain.id].vercelChallenge!.value} />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    <UiButton variant="primary" size="lg" className="sm:!h-[38px]" onClick={() => checkConnection(domain)} disabled={busy === domain.id}>
                      {busy === domain.id ? "Se verifică…" : "Verifică conexiunea"}
                    </UiButton>
                    {messages[domain.id] && <span className="text-sm text-ui-amber-fg">{messages[domain.id]}</span>}
                  </div>
                </div>
              )}
              {domain.status !== "pending" && (
                <FaviconField domain={domain} onChange={(url) => setDomains((prev) => prev.map((d) => (d.id === domain.id ? { ...d, favicon_url: url } : d)))} />
              )}
              {domain.status !== "pending" && <RedirectsPanel domain={domain} />}
              {domain.status !== "pending" && (
                <RootRedirect
                  key={`${domain.id}-${domain.root_redirect ?? ""}`}
                  domain={domain}
                  onSaved={(value) => setDomains((prev) => prev.map((d) => (d.id === domain.id ? { ...d, root_redirect: value } : d)))}
                />
              )}
            </UiCard>
          ))}
        </div>
      )}
    </div>
  );
}
