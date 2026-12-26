"use client";

import { useEffect, useState } from "react";
import { useUiVersion } from "@/lib/ui-version-context";

// Look of the picker. "classic" is what it always had; "next" is for organizations on the new interface (class names only, same behavior).
const LOOK = {
  classic: {
    overlay: "bg-black/70",
    panel: "rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl",
    head: "border-zinc-700",
    title: "text-white",
    muted: "text-zinc-400",
    search: "rounded-md border border-zinc-600 bg-zinc-950 text-white placeholder:text-zinc-400 focus:ring-emerald-500",
    close: "text-zinc-300 hover:text-white",
    err: "text-red-400",
    card: "rounded-lg border border-zinc-700 bg-zinc-950 hover:border-emerald-500",
    name: "text-zinc-200",
    more: "rounded border border-zinc-600 text-zinc-200 hover:bg-zinc-700",
  },
  next: {
    overlay: "bg-black/55",
    panel: "rounded-2xl border border-ui-line bg-ui-surface shadow-ui",
    head: "border-ui-line",
    title: "text-ui-t1",
    muted: "text-ui-t3",
    search: "rounded-[10px] border border-ui-line2 bg-ui-surface text-ui-t1 placeholder:text-ui-t3 focus:ring-ui-accent",
    close: "text-ui-t3 hover:text-ui-t1",
    err: "text-ui-red-fg",
    card: "rounded-xl border border-ui-line bg-ui-raised hover:border-ui-accent",
    name: "text-ui-t1",
    more: "rounded-lg bg-ui-raised text-ui-t1 hover:bg-ui-line",
  },
} as const;

interface LibraryImage {
  name: string;
  url: string;
  createdAt: string | null;
  bytes: number | null;
}

/** Picker over the images already uploaded to the bucket: thumbnails, search by file name, click to reuse. */
export default function ImageLibraryModal({
  onPick,
  onClose,
  endpoint = "/api/own-pages/images",
}: {
  /** Listing endpoint; the default serves the own-pages bucket, the other one the organization's product/upsell images */
  endpoint?: string;
  onPick: (image: { url: string; width: number; height: number }) => void;
  onClose: () => void;
}) {
  const t = LOOK[useUiVersion() === "new" ? "next" : "classic"];
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<LibraryImage[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);

  // Debounce the search box
  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function load(offset: number) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${endpoint}?q=${encodeURIComponent(search)}&offset=${offset}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Nu am putut încărca imaginile");
      setItems((prev) => (offset === 0 ? data.items : [...prev, ...data.items]));
      setTotal(data.total);
      setHasMore(data.hasMore);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nu am putut încărca imaginile");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Files in the bucket carry no stored size, so it is read from the image itself
  async function pick(image: LibraryImage) {
    setPicking(image.url);
    try {
      const size = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve({ width: el.naturalWidth, height: el.naturalHeight });
        el.onerror = () => reject(new Error("Imaginea nu s-a putut deschide"));
        el.src = image.url;
      });
      onPick({ url: image.url, ...size });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Imaginea nu s-a putut deschide");
      setPicking(null);
    }
  }

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 ${t.overlay}`} onClick={onClose}>
      <div className={`flex max-h-[85vh] w-full max-w-3xl flex-col ${t.panel}`} onClick={(e) => e.stopPropagation()}>
        <div className={`flex items-center gap-3 border-b p-4 ${t.head}`}>
          <h3 className={`text-base font-semibold ${t.title}`}>Imagini încărcate</h3>
          <span className={`text-xs ${t.muted}`}>{total} imagini</span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Caută după nume…"
            autoFocus
            className={`ml-auto w-56 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 ${t.search}`}
          />
          <button type="button" onClick={onClose} className={t.close} aria-label="Închide">
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-4">
          {error && <p className={`mb-3 text-sm ${t.err}`}>{error}</p>}
          {!loading && items.length === 0 && !error && (
            <p className={`py-10 text-center text-sm ${t.muted}`}>{search ? "Nicio imagine cu acest nume." : "Nu ai încărcat încă nicio imagine."}</p>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {items.map((image) => (
              <button
                key={image.url}
                type="button"
                onClick={() => void pick(image)}
                disabled={picking !== null}
                className={`group overflow-hidden text-left disabled:opacity-60 ${t.card}`}
              >
                <div className="flex aspect-square items-center justify-center bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                </div>
                <div className="px-2 py-1.5">
                  <p className={`truncate text-xs ${t.name}`} title={image.name}>
                    {image.name}
                  </p>
                  <p className={`text-[11px] ${t.muted}`}>
                    {image.createdAt ? new Date(image.createdAt).toLocaleDateString("ro-RO") : ""}
                    {image.bytes ? ` · ${Math.round(image.bytes / 1024)} KB` : ""}
                  </p>
                </div>
              </button>
            ))}
          </div>
          {loading && <p className={`py-4 text-center text-sm ${t.muted}`}>Se încarcă…</p>}
          {hasMore && !loading && (
            <div className="mt-4 text-center">
              <button type="button" onClick={() => void load(items.length)} className={`px-3 py-1.5 text-sm ${t.more}`}>
                Arată mai multe
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
