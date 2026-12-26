"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Search, Star } from "lucide-react";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiInput from "@/components/ui-new/Input";
import { ANGLES, CATEGORIES, angleByCode, angleLevel, anglesOfLevel, type CategoryKey } from "@/lib/playbook/angles";
import GeneratePanel from "./GeneratePanel";
import { NicheForm, ProductForm } from "./PlaybookForms";
import { buildImagePrompt, type PromptLang } from "@/lib/playbook/prompt";
import type { PlaybookData, PlaybookIdea } from "@/lib/playbook-data";

const CAT_COLOR: Record<CategoryKey, string> = { p: "#f0607f", s: "#2dc4b2", pr: "#f08a3c", o: "#a98beb", g: "#6c9bef" };

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function PlaybookNew() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<PlaybookData | null>(null);
  const [error, setError] = useState("");
  const [nicheId, setNicheId] = useState("");
  const [productId, setProductId] = useState("");
  const [cat, setCat] = useState<CategoryKey | "all">("all");
  const [query, setQuery] = useState("");
  const [onlyFav, setOnlyFav] = useState(false);
  const [openCode, setOpenCode] = useState<string | null>(null);
  const [lang, setLang] = useState<PromptLang>("ro");
  const [withProduct, setWithProduct] = useState<boolean | null>(null);
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");
  const [form, setForm] = useState<null | "niche-new" | "niche-edit" | "product-new" | "product-edit">(null);

  const isSuperadmin = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperadmin) router.replace("/admin/orders");
  }, [status, isSuperadmin, router]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("playbook-lang");
      if (saved === "ro" || saved === "en") setLang(saved);
    } catch {
      /* no storage */
    }
  }, []);

  const load = useCallback(() => {
    fetch("/api/superadmin/playbook")
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || `Eroare ${r.status}`);
        return j as PlaybookData;
      })
      .then((d) => {
        setData(d);
        setFavs(new Set(d.favorites));
        setNicheId((cur) => cur || d.niches[0]?.id || "");
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (isSuperadmin) load();
  }, [isSuperadmin, load]);

  const niche = data?.niches.find((n) => n.id === nicheId);
  const products = useMemo(() => data?.products.filter((p) => p.niche_id === nicheId) ?? [], [data, nicheId]);
  const product = products.find((p) => p.id === productId) ?? products[0];

  /** The idea for an angle: niche-level angles use the niche idea, the rest use the selected product */
  const ideaFor = useCallback(
    (code: string): PlaybookIdea | null => {
      if (!data || !niche) return null;
      if (angleLevel(code) === "niche") return data.ideas.find((i) => i.niche_id === niche.id && !i.product_id && i.angle_code === code) ?? null;
      return product ? data.ideas.find((i) => i.product_id === product.id && i.angle_code === code) ?? null : null;
    },
    [data, niche, product],
  );

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2200);
  };
  const copy = async (text: string) => flash((await copyText(text)) ? "Copiat" : "Nu am putut copia automat. Selectează textul și apasă Ctrl/Cmd+C.");

  const toggleFav = async (ideaId: string) => {
    const on = !favs.has(ideaId);
    setFavs((s) => {
      const n = new Set(s);
      if (on) n.add(ideaId);
      else n.delete(ideaId);
      return n;
    });
    try {
      const r = await fetch("/api/superadmin/playbook/favorite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ideaId, on }) });
      if (!r.ok) throw new Error();
    } catch {
      setFavs((s) => {
        const n = new Set(s);
        if (on) n.delete(ideaId);
        else n.add(ideaId);
        return n;
      });
      flash("Nu am putut salva favoritul");
    }
  };

  if (status === "loading" || !isSuperadmin) return null;

  const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const rows = ANGLES.filter((a) => {
    const idea = ideaFor(a.code);
    if (cat !== "all" && a.category !== cat) return false;
    if (onlyFav && !(idea && favs.has(idea.id))) return false;
    const q = norm(query.trim());
    if (!q) return true;
    return norm(`${a.title} ${idea?.headline ?? ""} ${(idea?.hooks ?? []).join(" ")}`).includes(q);
  });

  const open = openCode ? angleByCode(openCode) : null;
  const openIdea = openCode ? ideaFor(openCode) : null;
  const useProduct = withProduct ?? (open ? angleLevel(open.code) === "product" : false);
  const promptText = open && openIdea && niche ? buildImagePrompt({ lang, preset: niche.preset, angleCode: open.code, headline: openIdea.headline, scene: openIdea.scene, withProduct: useProduct, productName: product?.name }) : "";

  const chip = (active: boolean) => `rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${active ? "border-transparent bg-ui-t1 text-ui-bg" : "border-ui-line bg-ui-surface text-ui-t2 hover:bg-ui-raised"}`;

  return (
    <div className="mx-auto flex max-w-[1040px] flex-col gap-4">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Creative Playbook</h1>
        <p className="mt-1 max-w-[70ch] text-sm text-ui-t2">Idei de reclame gata făcute, pe nișe și produse: hook, headline, text, scenă și prompt de imagine 4:5. Nu ai nimic de completat.</p>
      </div>
      {error && <UiBanner tone="error" onDismiss={() => setError("")}>{error}</UiBanner>}

      {data && (
        <>
          <div className="flex flex-col gap-2" role="group" aria-label="Nișa activă">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-12 text-xs text-ui-t3">Nișă</span>
              {data.niches.map((n) => (
                <button key={n.id} type="button" aria-pressed={n.id === nicheId} className={chip(n.id === nicheId)} onClick={() => { setNicheId(n.id); setProductId(""); setOpenCode(null); }}>
                  <span className={`mr-1.5 inline-block h-[7px] w-[7px] rounded-full ${n.ready ? "bg-emerald-400" : "bg-amber-400"}`} aria-hidden="true" />{n.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-12 text-xs text-ui-t3">Produs</span>
              {products.length === 0 && <span className="text-[13px] text-ui-t3">niciun produs în nișă</span>}
              {products.map((p) => (
                <button key={p.id} type="button" aria-pressed={product?.id === p.id} className={chip(product?.id === p.id)} onClick={() => { setProductId(p.id); setOpenCode(null); }}>
                  <span className={`mr-1.5 inline-block h-[7px] w-[7px] rounded-full ${p.ready ? "bg-emerald-400" : "bg-amber-400"}`} aria-hidden="true" />{p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <UiButton size="sm" onClick={() => setForm("niche-new")}>+ Nișă nouă</UiButton>
            {niche && <UiButton size="sm" onClick={() => setForm("product-new")}>+ Produs nou în {niche.name}</UiButton>}
            {niche && <UiButton size="sm" variant="ghost" onClick={() => setForm("niche-edit")}>Faptele nișei</UiButton>}
            {product && <UiButton size="sm" variant="ghost" onClick={() => setForm("product-edit")}>Faptele produsului {product.name}</UiButton>}
          </div>

          {form === "niche-new" && <NicheForm mode="create" onCancel={() => setForm(null)} onDone={(id) => { setForm(null); if (id) { setNicheId(id); setProductId(""); } load(); }} />}
          {form === "niche-edit" && niche && <NicheForm mode="edit" nicheId={niche.id} initial={niche.brief} onCancel={() => setForm(null)} onDone={() => { setForm(null); load(); }} />}
          {form === "product-new" && niche && <ProductForm mode="create" nicheId={niche.id} onCancel={() => setForm(null)} onDone={(id) => { setForm(null); if (id) setProductId(id); load(); }} />}
          {form === "product-edit" && niche && product && <ProductForm mode="edit" nicheId={niche.id} productId={product.id} initial={product.brief} onCancel={() => setForm(null)} onDone={() => { setForm(null); load(); }} />}

          {niche && !open && !form && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <GeneratePanel key={`n-${niche.id}`} title={`Idei ale nișei ${niche.name}`} nicheId={niche.id} productId={null} total={anglesOfLevel("niche").length} have={data.ideas.filter((i) => i.niche_id === niche.id && !i.product_id).length} onChanged={load} />
              {product && <GeneratePanel key={`p-${product.id}`} title={`Idei ale produsului ${product.name}`} nicheId={niche.id} productId={product.id} total={anglesOfLevel("product").length} have={data.ideas.filter((i) => i.product_id === product.id).length} onChanged={load} />}
            </div>
          )}

          {niche && !open && !form && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
                  <UiInput className="!pl-9" placeholder="Caută o idee" aria-label="Caută" value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
                <button type="button" aria-pressed={cat === "all"} className={chip(cat === "all")} onClick={() => setCat("all")}>Toate</button>
                {(Object.keys(CATEGORIES) as CategoryKey[]).map((k) => (
                  <button key={k} type="button" aria-pressed={cat === k} className={chip(cat === k)} onClick={() => setCat(k)}>{CATEGORIES[k].name}</button>
                ))}
                <button type="button" aria-pressed={onlyFav} className={chip(onlyFav)} onClick={() => setOnlyFav((v) => !v)}>★ Favorite</button>
              </div>

              <UiCard className="overflow-hidden">
                {rows.length === 0 && <div className="p-6 text-sm text-ui-t3">Nicio idee nu se potrivește. Șterge căutarea sau schimbă categoria.</div>}
                {rows.map((a) => {
                  const idea = ideaFor(a.code);
                  const color = CAT_COLOR[a.category];
                  const level = angleLevel(a.code);
                  return (
                    <div key={a.code} className="flex items-center gap-3 border-t border-ui-line px-3.5 py-3 first:border-0" style={{ borderLeft: `4px solid ${color}` }}>
                      <button type="button" disabled={!idea} className="grid min-w-0 flex-1 grid-cols-1 gap-1 text-left disabled:cursor-default sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4" onClick={() => { setOpenCode(a.code); setWithProduct(null); }}>
                        <span>
                          <span className="mr-2 font-mono text-xs" style={{ color }}>{a.code}</span>
                          <b className="text-[14.5px] text-ui-t1">{a.title}</b>
                          <span className="block text-xs text-ui-t3">{CATEGORIES[a.category].name} · {level === "niche" ? "idee de nișă" : "idee de produs"}</span>
                        </span>
                        {idea ? (
                          <span>
                            <b className="block text-[14.5px] text-ui-t1">{idea.headline}</b>
                            <span className="text-[13.5px] text-ui-t2">{idea.hooks[0]}</span>
                          </span>
                        ) : (
                          <span className="text-[13.5px] text-ui-t3">Încă negenerată. Folosește „Generează” de mai sus.</span>
                        )}
                      </button>
                      {idea && (
                        <button type="button" aria-label="Favorit" aria-pressed={favs.has(idea.id)} className={`p-1 text-lg leading-none ${favs.has(idea.id) ? "text-amber-400" : "text-ui-t3"}`} onClick={() => toggleFav(idea.id)}>
                          <Star className="h-[18px] w-[18px]" fill={favs.has(idea.id) ? "currentColor" : "none"} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </UiCard>
              <p className="text-xs text-ui-t3">Ideile de nișă (Problemă, General) sunt comune tuturor produselor din {niche.name}. Cele de produs (Soluție, Produs, Ofertă) sunt ale produsului ales.</p>
            </>
          )}

          {niche && open && openIdea && (
            <div className="flex flex-col gap-4">
              <button type="button" className="inline-flex items-center gap-1.5 self-start text-sm text-ui-t2 hover:text-ui-t1" onClick={() => setOpenCode(null)}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />Înapoi la bibliotecă
              </button>
              <div className="flex flex-wrap items-start justify-between gap-3 pl-4" style={{ borderLeft: `6px solid ${CAT_COLOR[open.category]}` }}>
                <div>
                  <div className="font-mono text-xs" style={{ color: CAT_COLOR[open.category] }}>{open.code} · {CATEGORIES[open.category].name.toUpperCase()} · {(angleLevel(open.code) === "niche" ? niche.name : product?.name ?? "").toUpperCase()}</div>
                  <h2 className="mt-1 text-[26px] font-bold leading-tight text-ui-t1">{open.title}</h2>
                  <p className="mt-1 max-w-[66ch] text-sm text-ui-t2">{open.definition}</p>
                </div>
                <UiButton variant="primary" size="sm" onClick={() => copy(`${openIdea.hooks.join("\n")}\n\n${openIdea.headline}\n\n${openIdea.body}\n\nScena: ${openIdea.scene}\n\n${promptText}`)}><Copy className="h-3.5 w-3.5" aria-hidden="true" />Copiază tot</UiButton>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_1fr]">
                <div className="flex flex-col gap-3">
                  <Block title="Miza ideii"><p className="text-[15px] text-ui-t1">{openIdea.why}</p></Block>
                  <Block title="Hook-uri alternative">
                    {openIdea.hooks.map((h) => (
                      <div key={h} className="flex items-start justify-between gap-3 border-t border-ui-line py-2.5 first:border-0 first:pt-0">
                        <div className="text-[19px] font-semibold leading-snug text-ui-t1">„{h}”</div>
                        <CopyBtn onClick={() => copy(h)} />
                      </div>
                    ))}
                  </Block>
                  <Block title="Headline" action={<CopyBtn onClick={() => copy(openIdea.headline)} />}><div className="text-[22px] font-bold leading-tight text-ui-t1">{openIdea.headline}</div></Block>
                  <Block title="Text principal" action={<CopyBtn onClick={() => copy(openIdea.body)} />}><p className="text-[15.5px] text-ui-t1">{openIdea.body}</p></Block>
                  <Block title="Scena din imagine" action={<CopyBtn onClick={() => copy(openIdea.scene)} />}><p className="text-[15.5px] text-ui-t1">{openIdea.scene}</p></Block>
                </div>
                <UiCard className="h-fit p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ui-t2">Prompt pentru imagine 4:5</h3>
                    <button type="button" aria-label="Favorit" aria-pressed={favs.has(openIdea.id)} className={favs.has(openIdea.id) ? "text-amber-400" : "text-ui-t3"} onClick={() => toggleFav(openIdea.id)}>
                      <Star className="h-5 w-5" fill={favs.has(openIdea.id) ? "currentColor" : "none"} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {(["ro", "en"] as const).map((l) => (
                      <button key={l} type="button" aria-pressed={lang === l} className={chip(lang === l)} onClick={() => { setLang(l); try { localStorage.setItem("playbook-lang", l); } catch { /* no storage */ } }}>{l === "ro" ? "Română" : "English"}</button>
                    ))}
                  </div>
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    <button type="button" aria-pressed={useProduct} className={chip(useProduct)} onClick={() => setWithProduct(true)}>Cu produs în cadru</button>
                    <button type="button" aria-pressed={!useProduct} className={chip(!useProduct)} onClick={() => setWithProduct(false)}>Fără produs</button>
                  </div>
                  <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap rounded-lg border border-ui-line bg-ui-bg p-3 font-sans text-[13px] text-ui-t1">{promptText}</pre>
                  <UiButton variant="primary" className="mt-3" onClick={() => copy(promptText)}><Copy className="h-4 w-4" aria-hidden="true" />Copiază promptul</UiButton>
                  <p className="mt-2 text-xs text-ui-t3">Doar format 4:5. Când alegi „Cu produs în cadru”, atașezi poza produsului ca referință în generatorul de imagini.</p>
                </UiCard>
              </div>
            </div>
          )}
        </>
      )}
      {toast && <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-ui-t1 px-4 py-2 text-sm text-ui-bg">{toast}</div>}
    </div>
  );
}

function Block({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <UiCard className="p-4">
      <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-ui-t2">{title}</h3>{action}</div>
      {children}
    </UiCard>
  );
}

function CopyBtn({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} className="rounded-md border border-ui-line px-2.5 py-1 text-xs font-medium text-ui-t1 hover:bg-ui-raised">Copiază</button>;
}
