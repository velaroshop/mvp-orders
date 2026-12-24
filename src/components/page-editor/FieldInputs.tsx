"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { getPath, setPath, type FieldDef } from "@/lib/page-block-schemas";
import FbReactionIcon from "@/components/page-blocks/FbReactionIcon";
import { FB_REACTIONS } from "@/lib/page-blocks";
import { useSession } from "next-auth/react";
import { loadFooters, type FooterRow } from "@/lib/footer-library-client";
import { loadLandingPages, type LandingRow } from "@/lib/landing-picker-client";
import { loadLegalPages, type LegalRow } from "@/lib/legal-picker-client";
import { uploadPageVideo } from "@/lib/upload-page-video-client";
import { uploadPageImage } from "@/lib/upload-page-image-client";
import ImageLibraryModal from "./ImageLibraryModal";
import { SortableList, SortableRow, arrayMove } from "./SortableList";

type Obj = Record<string, unknown>;

// Loaded only when a rich text block is opened, so the editor stays light for every other block
const RichTextField = dynamic(() => import("./RichTextField"), {
  ssr: false,
  loading: () => <div className="ed-input h-[260px] rounded-md border border-zinc-600 bg-zinc-900" />,
});

const inputClass =
  "ed-input w-full rounded-md border border-zinc-600 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500";
const smallButton =
  "ed-btn rounded border border-zinc-600 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40";

function Label({ def }: { def: FieldDef }) {
  return (
    <div className="mb-1">
      <span className="text-sm font-medium text-zinc-200">{def.label}</span>
      {def.help && <span className="ml-2 text-xs text-zinc-400">{def.help}</span>}
    </div>
  );
}

/** Image field: paste a URL or upload a file (resized and compressed on the server, stored in Supabase Storage). */
function ImageField({
  value,
  maxWidth,
  minWidth,
  onChange,
}: {
  value: unknown;
  maxWidth: number;
  minWidth?: number;
  onChange: (value: unknown, extras?: Record<string, unknown>) => void;
}) {
  const src = typeof value === "string" ? value : "";
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [tooSmall, setTooSmall] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);

  async function handleFile(file: File) {
    setError(null);
    setNote(null);
    setTooSmall(null);
    setUploading(true);
    try {
      const uploaded = await uploadPageImage(file, maxWidth);
      onChange(uploaded.url, { width: uploaded.width, height: uploaded.height });
      setNote(`Încărcat: ${uploaded.width}×${uploaded.height}px, ${Math.round(uploaded.bytes / 1024)} KB (original ${Math.round(uploaded.originalBytes / 1024)} KB)`);
      if (minWidth && uploaded.width < minWidth) {
        setTooSmall(`Imaginea are doar ${uploaded.width}px lățime (recomandat minim ${minWidth}px): poate arăta neclar pe telefon. Nu se mărește automat; încarcă o versiune mai mare.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Încărcarea a eșuat");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          type="text"
          value={src}
          placeholder="https://… sau încarcă un fișier"
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={`${smallButton} shrink-0 whitespace-nowrap`}>
          {uploading ? "Se încarcă…" : "Încarcă"}
        </button>
        <button type="button" onClick={() => setLibraryOpen(true)} disabled={uploading} className={`${smallButton} shrink-0 whitespace-nowrap`}>
          Bibliotecă
        </button>
      </div>
      {libraryOpen && (
        <ImageLibraryModal
          onClose={() => setLibraryOpen(false)}
          onPick={(image) => {
            setLibraryOpen(false);
            setError(null);
            setNote(null);
            setTooSmall(null);
            onChange(image.url, { width: image.width, height: image.height });
            if (minWidth && image.width < minWidth) {
              setTooSmall(`Imaginea are doar ${image.width}px lățime (recomandat minim ${minWidth}px): poate arăta neclar pe telefon.`);
            }
          }}
        />
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      {note && <p className="text-xs text-emerald-400">{note}</p>}
      {tooSmall && <p className="text-xs text-amber-400">{tooSmall}</p>}
      {/^(https?:\/\/|\/)/i.test(src) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-20 w-auto max-w-full rounded border border-zinc-700 bg-white object-contain" />
      )}
    </div>
  );
}

/** Video field: paste the address of an MP4 or upload one (kept as it is, up to 4 MB). */
function VideoField({ value, onChange }: { value: unknown; onChange: (value: unknown) => void }) {
  const src = typeof value === "string" ? value : "";
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setNote(null);
    setUploading(true);
    try {
      const uploaded = await uploadPageVideo(file);
      onChange(uploaded.url);
      setNote(`Încărcat: ${Math.round(uploaded.bytes / 1024)} KB`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Încărcarea a eșuat");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input type="text" value={src} placeholder="https://….mp4 sau încarcă un fișier" onChange={(e) => onChange(e.target.value)} className={inputClass} />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={`${smallButton} shrink-0 whitespace-nowrap`}>
          {uploading ? "Se încarcă…" : "Încarcă"}
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="video/mp4"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      {note && <p className="text-xs text-emerald-400">{note}</p>}
      {/^(https?:\/\/|\/)/i.test(src) && <video src={src} muted playsInline controls preload="metadata" className="h-24 w-auto max-w-full rounded border border-zinc-700 bg-black" />}
    </div>
  );
}

/**
 * Choice among the organization's landing pages (instead of typing the slug): fills the slug and the organization slug.
 * A landing page whose product is in testing is marked, so a test offer is not wired to a real page by mistake.
 */
function LandingPicker({ value, onChange }: { value: unknown; onChange: (value: unknown, extras?: Record<string, unknown>) => void }) {
  const { data: session } = useSession();
  const user = session?.user as { activeOrganizationId?: string; organizations?: { id: string; slug?: string }[] } | undefined;
  const orgSlug = user?.organizations?.find((o) => o.id === user.activeOrganizationId)?.slug ?? "";
  const [pages, setPages] = useState<LandingRow[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadLandingPages().then((rows) => !cancelled && setPages(rows));
    return () => {
      cancelled = true;
    };
  }, []);

  const current = typeof value === "string" ? value : "";
  const selected = pages?.find((p) => p.slug === current);
  const unknown = current !== "" && pages !== null && !selected;
  return (
    <div className="space-y-1">
      <select
        value={current}
        onChange={(e) => onChange(e.target.value, { org: orgSlug })}
        className={inputClass}
      >
        <option value="">Alege landing page-ul…</option>
        {(pages ?? []).map((p) => (
          <option key={p.id} value={p.slug}>
            {p.name} ({p.slug}){p.productName ? ` — ${p.productName}` : ""}
            {p.productStatus === "testing" ? " 🧪 test" : ""}
          </option>
        ))}
        {unknown && <option value={current}>{current} (necunoscut)</option>}
      </select>
      {selected?.productStatus === "testing" && <p className="text-xs text-amber-400">Produsul acestui landing page e în modul testing: comenzile sunt comenzi de test, nu se trimit la Helpship.</p>}
      {selected && selected.status !== "published" && <p className="text-xs text-amber-400">Landing page-ul nu e publicat (stare: {selected.status}).</p>}
      {unknown && <p className="text-xs text-red-400">Acest slug nu e printre landing page-urile organizației active: formularul nu se va încărca dacă e scris greșit.</p>}
      {pages !== null && pages.length === 0 && <p className="text-xs text-amber-400">Nu am găsit landing page-uri (sau nu ai acces la lista lor).</p>}
      {orgSlug && <p className="text-xs text-zinc-400">Organizație: {orgSlug}</p>}
    </div>
  );
}

/** Choice among the organization's footers; "" = whichever footer is the default */
function FooterPicker({ value, onChange }: { value: unknown; onChange: (value: unknown) => void }) {
  const [footers, setFooters] = useState<FooterRow[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadFooters().then((rows) => !cancelled && setFooters(rows));
    return () => {
      cancelled = true;
    };
  }, []);

  const current = typeof value === "string" ? value : "";
  const defaultName = footers?.find((f) => f.is_default)?.name;
  const missing = current !== "" && footers !== null && !footers.some((f) => f.id === current);
  return (
    <div className="space-y-1">
      <select value={current} onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)} className={inputClass}>
        <option value="">Footerul implicit{defaultName ? ` (${defaultName})` : ""}</option>
        {(footers ?? []).map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
        {missing && <option value={current}>(footer șters)</option>}
      </select>
      {footers !== null && footers.length === 0 && <p className="text-xs text-amber-400">Nu ai încă niciun footer. Creează unul în biblioteca de footere.</p>}
      {missing && <p className="text-xs text-amber-400">Footerul ales nu mai există: se folosește footerul implicit.</p>}
    </div>
  );
}

const OTHER_LINK = "__other";

/**
 * Address of a footer link: choice among the legal pages (fills "/<slug>" and, when the link text is empty or still the title
 * of a legal page, the link text), or "Alt link…" for an address typed by hand. The address is stored as plain text, as before.
 */
function LegalLinkPicker({ value, onChange }: { value: unknown; onChange: (value: unknown, extras?: Record<string, unknown>) => void }) {
  const [pages, setPages] = useState<LegalRow[] | null>(null);
  const [custom, setCustom] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadLegalPages().then((rows) => !cancelled && setPages(rows));
    return () => {
      cancelled = true;
    };
  }, []);

  const current = typeof value === "string" ? value : "";
  const match = pages?.find((p) => `/${p.slug}` === current);
  // Until the list is loaded (or when it is empty) the address stays a plain text field
  const manual = pages === null || pages.length === 0 || custom || (current !== "" && !match);
  const selectValue = manual ? OTHER_LINK : (match ? current : "");
  return (
    <div className="space-y-1">
      {pages !== null && pages.length > 0 && (
        <select
          value={selectValue}
          onChange={(e) => {
            if (e.target.value === OTHER_LINK) {
              setCustom(true);
              if (match) onChange("");
              return;
            }
            setCustom(false);
            const page = pages.find((p) => `/${p.slug}` === e.target.value);
            onChange(e.target.value, page ? { label: page.title, titles: pages.map((p) => p.title) } : undefined);
          }}
          className={inputClass}
        >
          <option value="">Alege pagina legală…</option>
          {pages.map((p) => (
            <option key={p.id} value={`/${p.slug}`}>
              {p.title} (/{p.slug}){p.status !== "published" ? " — draft" : ""}
            </option>
          ))}
          <option value={OTHER_LINK}>Alt link…</option>
        </select>
      )}
      {manual && (
        <input
          type="text"
          value={current}
          placeholder="https://… sau /pagina sau #ancora"
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        />
      )}
      {match && match.status !== "published" && <p className="text-xs text-amber-400">Pagina legală nu e publicată: linkul nu se va deschide până o publici.</p>}
    </div>
  );
}

function FieldInput({
  def,
  value,
  onChange,
}: {
  def: FieldDef;
  value: unknown;
  onChange: (value: unknown, extras?: Record<string, unknown>) => void;
}) {
  switch (def.kind) {
    case "text":
    case "url":
      return (
        <input
          type="text"
          value={typeof value === "string" ? value : ""}
          placeholder={def.placeholder}
          maxLength={def.kind === "text" ? def.maxLength : undefined}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        />
      );

    case "textarea":
      return (
        <textarea
          value={typeof value === "string" ? value : ""}
          rows={def.rows ?? 3}
          placeholder={def.placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} font-mono`}
        />
      );

    case "image":
      return <ImageField value={value} maxWidth={def.maxWidth ?? 800} minWidth={def.minWidth} onChange={onChange} />;

    case "color": {
      const hex = typeof value === "string" ? value : "";
      const picker = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#000000";
      return (
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={picker}
            onChange={(e) => onChange(e.target.value)}
            className="ed-input h-9 w-14 cursor-pointer rounded border border-zinc-600 bg-zinc-900"
          />
          <input type="text" value={hex} onChange={(e) => onChange(e.target.value)} className={inputClass} placeholder="#000000" />
        </div>
      );
    }

    case "number":
      return (
        <input
          type="number"
          value={typeof value === "number" ? value : ""}
          min={def.min}
          max={def.max}
          onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
          className={inputClass}
        />
      );

    case "toggle":
      return (
        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-200">
          <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />
          <span>Da</span>
        </label>
      );

    case "video":
      return <VideoField value={value} onChange={onChange} />;

    case "richtext":
      return <RichTextField value={typeof value === "string" ? value : ""} onChange={onChange} />;

    case "landingPicker":
      return <LandingPicker value={value} onChange={onChange} />;

    case "footerPicker":
      return <FooterPicker value={value} onChange={onChange} />;

    case "legalLink":
      return <LegalLinkPicker value={value} onChange={onChange} />;

    case "reactions": {
      const chosen = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div className="flex flex-wrap gap-2">
          {FB_REACTIONS.map((reaction) => {
            const on = chosen.includes(reaction);
            return (
              <button
                key={reaction}
                type="button"
                title={reaction}
                aria-pressed={on}
                disabled={!on && chosen.length >= def.max}
                onClick={() => onChange(on ? chosen.filter((r) => r !== reaction) : [...chosen, reaction])}
                className={`rounded-md border p-1.5 disabled:opacity-30 ${on ? "border-emerald-500 bg-zinc-700" : "border-zinc-600 bg-zinc-900 hover:bg-zinc-700"}`}
              >
                <FbReactionIcon type={reaction} size={22} />
              </button>
            );
          })}
        </div>
      );
    }

    case "select":
      return (
        <select
          value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
          onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value)}
          className={inputClass}
        >
          {def.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );

    case "strings": {
      const list = Array.isArray(value) ? (value as string[]) : [];
      const ids = list.map((_, i) => `s${i}`);
      return (
        <div className="space-y-2">
          <SortableList ids={ids} onMove={(from, to) => onChange(arrayMove(list, from, to))}>
            <div className="space-y-2">
              {list.map((item, i) => (
                <SortableRow key={ids[i]} id={ids[i]} as="div">
                  {(handle) => (
                    <div className="flex items-center gap-2">
                      {handle}
                      <input
                        type="text"
                        value={typeof item === "string" ? item : ""}
                        onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))}
                        className={inputClass}
                      />
                      <button type="button" className={smallButton} onClick={() => onChange(list.filter((_, j) => j !== i))} aria-label="Șterge">
                        ✕
                      </button>
                    </div>
                  )}
                </SortableRow>
              ))}
            </div>
          </SortableList>
          <button type="button" className={smallButton} onClick={() => onChange([...list, ""])}>
            + {def.addLabel}
          </button>
        </div>
      );
    }

    case "items": {
      const list = Array.isArray(value) ? (value as Obj[]) : [];
      const ids = list.map((_, i) => `i${i}`);
      const move = (from: number, to: number) => {
        if (to < 0 || to >= list.length) return;
        onChange(arrayMove(list, from, to));
      };
      return (
        <div className="space-y-3">
          <SortableList ids={ids} onMove={move}>
            <div className="space-y-3">
              {list.map((item, i) => (
                <SortableRow key={ids[i]} id={ids[i]} as="div">
                  {(handle) => (
                    <div className="rounded-lg border border-zinc-700 bg-zinc-800/60 p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                          {handle}
                          {def.itemLabel} {i + 1}
                        </span>
                        <div className="flex gap-1">
                          <button type="button" className={smallButton} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="Mută sus">
                            ↑
                          </button>
                          <button type="button" className={smallButton} disabled={i === list.length - 1} onClick={() => move(i, i + 1)} aria-label="Mută jos">
                            ↓
                          </button>
                          <button type="button" className={smallButton} onClick={() => onChange(list.filter((_, j) => j !== i))} aria-label="Șterge">
                            ✕
                          </button>
                        </div>
                      </div>
                      <FieldsPanel fields={def.fields} value={item} onChange={(next) => onChange(list.map((x, j) => (j === i ? next : x)))} />
                    </div>
                  )}
                </SortableRow>
              ))}
            </div>
          </SortableList>
          <button type="button" className={smallButton} onClick={() => onChange([...list, def.newItem()])}>
            + {def.addLabel}
          </button>
        </div>
      );
    }
  }
}

const STYLE_CLIPBOARD_KEY = "velaro-form-v4-style";
// Texts of the form look: kept from the target form unless "Copiază și textele" is checked
const STYLE_TEXT_KEYS = ["title", "pill", "notes", "upsellTitle"];

/** Copy the V4 look of this form block, or paste a copied look onto it (same browser; also put on the clipboard as text). */
function StyleCopy({ value, onChange }: { value: Obj; onChange: (next: Obj) => void }) {
  const [withTexts, setWithTexts] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function copy() {
    const style = value.style && typeof value.style === "object" ? value.style : {};
    const json = JSON.stringify({ kind: "form-v4-style", style });
    try {
      localStorage.setItem(STYLE_CLIPBOARD_KEY, json);
    } catch {
      /* storage can be blocked: the clipboard below still works */
    }
    navigator.clipboard?.writeText(json).catch(() => {});
    setMessage("Stilul a fost copiat. Deschide alt formular V4 și apasă „Lipește stilul”.");
  }

  async function paste() {
    let json: string | null = null;
    try {
      json = localStorage.getItem(STYLE_CLIPBOARD_KEY);
    } catch {
      json = null;
    }
    if (!json) {
      try {
        json = (await navigator.clipboard?.readText()) ?? null;
      } catch {
        json = null;
      }
    }
    let source: Obj | null = null;
    try {
      const parsed = json ? JSON.parse(json) : null;
      if (parsed && parsed.kind === "form-v4-style" && parsed.style && typeof parsed.style === "object") source = parsed.style as Obj;
    } catch {
      source = null;
    }
    if (!source) {
      setMessage("Nu am găsit niciun stil copiat. Apasă mai întâi „Copiază stilul” pe formularul model.");
      return;
    }
    const current = value.style && typeof value.style === "object" ? (value.style as Obj) : {};
    const merged: Obj = { ...source };
    if (!withTexts) for (const k of STYLE_TEXT_KEYS) if (k in current) merged[k] = current[k];
    onChange({ ...value, style: merged });
    setMessage(withTexts ? "Stilul și textele au fost lipite." : "Stilul a fost lipit. Textele formularului au rămas cele de dinainte.");
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <button type="button" onClick={copy} className={smallButton}>Copiază stilul</button>
        <button type="button" onClick={paste} className={smallButton}>Lipește stilul</button>
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-200">
        <input type="checkbox" checked={withTexts} onChange={(e) => setWithTexts(e.target.checked)} className="h-4 w-4" />
        <span>Lipește și textele (titlu, etichetă, garanții)</span>
      </label>
      {message && <p className="text-xs text-zinc-300">{message}</p>}
    </div>
  );
}

/** Renders the settings fields of a block (or of one item of a list) and reports the updated object. */
export function FieldsPanel({ fields, value, onChange }: { fields: FieldDef[]; value: Obj; onChange: (next: Obj) => void }) {
  return (
    <div className="space-y-4">
      {fields
        .filter((def) => !def.showIf || String(getPath(value, def.showIf.key)) === String(def.showIf.equals))
        .map((def) => def.kind === "styleCopy" ? (
        <div key={def.key}>
          <StyleCopy value={value} onChange={onChange} />
        </div>
      ) : def.kind === "heading" ? (
        <div key={def.key} className="border-t border-zinc-700 pt-4 text-xs font-bold uppercase tracking-wide text-zinc-300">
          {def.label}
        </div>
      ) : (
        <div key={def.key}>
          <Label def={def} />
          <FieldInput
            def={def}
            value={getPath(value, def.key)}
            onChange={(v, extras) => {
              let next = setPath(value, def.key, v);
              // Width and height of an image keep their proportions: changing one adjusts the other
              if (def.kind === "number" && def.keepRatioWith && typeof v === "number") {
                const oldSelf = getPath(value, def.key);
                const oldOther = getPath(value, def.keepRatioWith);
                if (typeof oldSelf === "number" && oldSelf > 0 && typeof oldOther === "number") {
                  next = setPath(next, def.keepRatioWith, Math.max(1, Math.round((v * oldOther) / oldSelf)));
                }
              }
              // An uploaded image also fills in its size (image blocks reserve the space, so the page does not jump)
              // A landing page choice also fills the organization slug of the block
              if (def.kind === "landingPicker" && extras && typeof extras.org === "string") next = setPath(next, def.orgKey, extras.org);
              // A legal page choice also fills the link text, unless the text was typed by hand
              if (def.kind === "legalLink" && extras && typeof extras.label === "string") {
                const text = getPath(value, def.labelKey);
                const titles = Array.isArray(extras.titles) ? (extras.titles as string[]) : [];
                if (typeof text !== "string" || text.trim() === "" || titles.includes(text)) next = setPath(next, def.labelKey, extras.label);
              }
              if (def.kind === "image" && def.dims && extras) {
                if (def.dims.width && typeof extras.width === "number") next = setPath(next, def.dims.width, extras.width);
                if (def.dims.height && typeof extras.height === "number") next = setPath(next, def.dims.height, extras.height);
              }
              onChange(next);
            }}
          />
        </div>
      ))}
    </div>
  );
}
