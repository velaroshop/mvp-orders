"use client";

import { useState, useRef, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Download, ImageIcon, Loader2, Upload, X } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiInput from "@/components/ui-new/Input";

interface CompressedFile {
  name: string;
  originalSize: number;
  compressedSize: number;
  isAnimated: boolean;
  pages: number;
  url: string;
  savings: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

const ALLOWED_EXTS = [".webp", ".jpg", ".jpeg", ".png"];

export default function ImageCompressNew() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [files, setFiles] = useState<File[]>([]);
  const [urlItems, setUrlItems] = useState<{ url: string; name: string }[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState("");
  const [quality, setQuality] = useState(70);
  const [effort, setEffort] = useState(4);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState<CompressedFile[]>([]);
  const [errors, setErrors] = useState<{ name: string; message: string }[]>([]);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user) router.replace("/admin/orders");
  }, [status, session, router]);

  if (status === "loading" || !session?.user) return null;

  function handleFileSelect(selected: FileList | null) {
    if (!selected) return;
    const imageFiles = Array.from(selected).filter((f) => ALLOWED_EXTS.some((ext) => f.name.toLowerCase().endsWith(ext)));
    if (imageFiles.length === 0) return;
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => f.name));
      return [...prev, ...imageFiles.filter((f) => !existing.has(f.name))];
    });
    setResults([]);
    setErrors([]);
  }

  function removeFile(name: string) {
    setFiles((prev) => prev.filter((f) => f.name !== name));
    setResults((prev) => {
      const r = prev.find((r) => r.name === name);
      if (r) URL.revokeObjectURL(r.url);
      return prev.filter((r) => r.name !== name);
    });
  }

  function addUrl() {
    setUrlError("");
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    try {
      new URL(trimmed);
    } catch {
      setUrlError("URL invalid");
      return;
    }
    const name = trimmed.split("/").pop()?.split("?")[0] || "image.webp";
    if (urlItems.some((u) => u.url === trimmed)) {
      setUrlError("URL deja adăugat");
      return;
    }
    setUrlItems((prev) => [...prev, { url: trimmed, name }]);
    setUrlInput("");
    setResults([]);
    setErrors([]);
  }

  function removeUrl(url: string) {
    setUrlItems((prev) => prev.filter((u) => u.url !== url));
    setResults((prev) => {
      const name = url.split("/").pop()?.split("?")[0] || "image.webp";
      const r = prev.find((r) => r.name === name);
      if (r) URL.revokeObjectURL(r.url);
      return prev.filter((r) => r.name !== name);
    });
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files);
  }

  async function handleCompress() {
    const totalItems = files.length + urlItems.length;
    if (totalItems === 0 || isProcessing) return;
    setIsProcessing(true);
    setResults([]);
    setErrors([]);

    const newResults: CompressedFile[] = [];
    const newErrors: { name: string; message: string }[] = [];

    const allItems: Array<{ type: "file"; file: File } | { type: "url"; url: string; name: string }> = [
      ...files.map((f) => ({ type: "file" as const, file: f })),
      ...urlItems.map((u) => ({ type: "url" as const, ...u })),
    ];

    for (let i = 0; i < allItems.length; i++) {
      const item = allItems[i];
      setProgress({ current: i + 1, total: allItems.length });

      try {
        const fd = new FormData();
        fd.append("quality", quality.toString());
        fd.append("effort", effort.toString());

        let itemName: string;
        if (item.type === "file") {
          fd.append("file", item.file);
          itemName = item.file.name;
        } else {
          fd.append("url", item.url);
          itemName = item.name;
        }

        const response = await fetch("/api/superadmin/compress-image", { method: "POST", body: fd });

        if (!response.ok) {
          const data = await response.json();
          newErrors.push({ name: itemName, message: data.error || "Eroare necunoscută" });
          continue;
        }

        const compressedSize = parseInt(response.headers.get("X-Compressed-Size") || "0", 10);
        const originalSize = parseInt(response.headers.get("X-Original-Size") || "0", 10);
        const isAnimated = response.headers.get("X-Is-Animated") === "true";
        const pages = parseInt(response.headers.get("X-Pages") || "1", 10);

        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);

        newResults.push({
          name: itemName,
          originalSize,
          compressedSize,
          isAnimated,
          pages,
          url: blobUrl,
          savings: Math.round((1 - compressedSize / originalSize) * 100),
        });
      } catch (err) {
        const name = item.type === "file" ? item.file.name : item.name;
        newErrors.push({ name, message: err instanceof Error ? err.message : "Eroare necunoscută" });
      }
    }

    setResults(newResults);
    setErrors(newErrors);
    setProgress(null);
    setIsProcessing(false);
  }

  function downloadAll() {
    results.forEach((r) => {
      const a = document.createElement("a");
      a.href = r.url;
      a.download = r.name.replace(/\.(webp|jpg|jpeg|png)$/i, `_q${quality}.webp`);
      a.click();
    });
  }

  const totalOriginal = results.reduce((s, r) => s + r.originalSize, 0);
  const totalCompressed = results.reduce((s, r) => s + r.compressedSize, 0);
  const totalSavings = totalOriginal > 0 ? Math.round((1 - totalCompressed / totalOriginal) * 100) : 0;
  const total = files.length + urlItems.length;

  const slider = (label: string, value: number, min: number, max: number, step: number, set: (n: number) => void, a: string, b: string, hint?: string) => (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={`sl-${label}`} className="text-sm font-semibold text-ui-t2">{label}{hint && <span className="ml-1.5 text-xs font-normal text-ui-t3">({hint})</span>}</label>
        <span className="font-mono text-sm font-bold text-ui-accent-fg">{value}</span>
      </div>
      <input id={`sl-${label}`} type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(parseInt(e.target.value))} className="w-full accent-[var(--ui-accent)]" />
      <div className="mt-1 flex justify-between text-xs text-ui-t3"><span>{a}</span><span>{b}</span></div>
    </div>
  );

  return (
    <div className="mx-auto flex max-w-[860px] flex-col gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Convertor și compresor WebP</h1>
          <UiBadge tone="amber">Beta</UiBadge>
        </div>
        <p className="mt-1 text-sm text-ui-t2">Convertește JPG, JPEG sau PNG în WebP sau comprimă fișiere WebP existente. Nu se stochează nimic în bucket.</p>
      </div>

      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Alege imagini"
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInputRef.current?.click(); } }}
        className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed px-5 py-9 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent ${isDragging ? "border-ui-accent bg-ui-accent-bg" : "border-ui-line2 bg-ui-surface hover:border-ui-t3"}`}
      >
        <input ref={fileInputRef} type="file" accept=".webp,.jpg,.jpeg,.png,image/webp,image/jpeg,image/png" multiple className="hidden" aria-hidden="true" tabIndex={-1} onChange={(e) => handleFileSelect(e.target.files)} onClick={(e) => e.stopPropagation()} />
        <span className="mb-1.5 grid h-[52px] w-[52px] place-items-center rounded-[14px] bg-ui-raised text-ui-t2"><Upload className="h-6 w-6" aria-hidden="true" /></span>
        <b className="text-[15px] text-ui-t1">Trage imaginile aici sau dă click</b>
        <span className="text-[13px] text-ui-t3">WebP · JPG · JPEG · PNG → WebP · Max 20 MB per fișier</span>
      </div>

      {/* URL input */}
      <UiCard className="flex flex-col gap-3 p-[18px]">
        <h3 className="text-[15px] font-bold text-ui-t1">Sau adaugă după link</h3>
        <div className="flex gap-2">
          <UiInput type="url" aria-label="Link imagine" value={urlInput} onChange={(e) => { setUrlInput(e.target.value); setUrlError(""); }} onKeyDown={(e) => e.key === "Enter" && addUrl()} placeholder="https://example.com/imagine.webp" invalid={!!urlError} />
          <UiButton onClick={addUrl} className="!h-[42px] shrink-0">Adaugă</UiButton>
        </div>
        {urlError && <p role="alert" className="-mt-1 text-xs text-ui-red-fg">{urlError}</p>}
        {urlItems.length > 0 && (
          <div className="overflow-hidden rounded-[10px] border border-ui-line">
            {urlItems.map((u) => (
              <div key={u.url} className="flex items-center gap-3 border-t border-ui-line px-3.5 py-2.5 first:border-0">
                <div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-semibold text-ui-t1">{u.name}</p><p className="truncate text-xs text-ui-t3">{u.url}</p></div>
                <button type="button" onClick={() => removeUrl(u.url)} aria-label={`Scoate ${u.name}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ui-t3 hover:bg-ui-raised hover:text-ui-red-fg"><X className="h-4 w-4" aria-hidden="true" /></button>
              </div>
            ))}
          </div>
        )}
      </UiCard>

      {/* Files queued */}
      {files.length > 0 && (
        <UiCard className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-ui-line px-3.5 py-3">
            <b className="text-sm text-ui-t1">{files.length} fișier{files.length !== 1 ? "e" : ""} selectat{files.length !== 1 ? "e" : ""}</b>
            <UiButton size="sm" onClick={() => { setFiles([]); setResults([]); setErrors([]); }}>Șterge tot</UiButton>
          </div>
          {files.map((f) => (
            <div key={f.name} className="flex items-center gap-3 border-t border-ui-line px-3.5 py-2.5 first:border-0">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-ui-raised text-ui-t3"><ImageIcon className="h-5 w-5" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-semibold text-ui-t1">{f.name}</p><p className="text-xs text-ui-t3">{formatBytes(f.size)}</p></div>
              <button type="button" onClick={(e) => { e.stopPropagation(); removeFile(f.name); }} aria-label={`Scoate ${f.name}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ui-t3 hover:bg-ui-raised hover:text-ui-red-fg"><X className="h-4 w-4" aria-hidden="true" /></button>
            </div>
          ))}
        </UiCard>
      )}

      {/* Settings */}
      <UiCard className="flex flex-col gap-5 p-[18px]">
        <h3 className="text-[15px] font-bold text-ui-t1">Setări compresie</h3>
        {slider("Calitate", quality, 30, 95, 5, setQuality, "30 · compresie maximă", "95 · calitate maximă")}
        {slider("Efort compresie", effort, 0, 6, 1, setEffort, "0 · rapid", "6 · lent, optim", "mai mare = fișier mai mic, mai lent")}
      </UiCard>

      <UiButton variant="primary" size="lg" className="!h-[46px] w-full !text-[14.5px]" onClick={handleCompress} disabled={total === 0 || isProcessing}>
        {isProcessing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {isProcessing ? (progress ? `Se procesează ${progress.current} / ${progress.total}...` : "Se procesează...") : total > 0 ? `Comprimă ${total} element${total !== 1 ? "e" : ""}` : "Comprimă"}
      </UiButton>
      {progress && <div className="h-2 overflow-hidden rounded bg-ui-raised" aria-hidden="true"><i className="block h-full bg-ui-accent transition-[width]" style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }} /></div>}

      {errors.length > 0 && (
        <UiBanner tone="error">
          {errors.map((e) => <p key={e.name}><b>{e.name}:</b> {e.message}</p>)}
        </UiBanner>
      )}

      {results.length > 0 && (
        <div className="flex flex-col gap-3">
          {results.length > 1 && (
            <UiCard className="flex flex-wrap items-center justify-between gap-3 p-[18px]">
              <div>
                <p className="text-[13px] text-ui-t3">Total</p>
                <p className="text-[17px] font-bold text-ui-t1">{formatBytes(totalOriginal)} → <span className="text-ui-green-fg">{formatBytes(totalCompressed)}</span></p>
                <p className="text-[13px] text-ui-t2">Economie totală: <b className="text-ui-green-fg">{totalSavings}%</b></p>
              </div>
              <UiButton variant="primary" onClick={downloadAll}><Download className="h-4 w-4" aria-hidden="true" />Descarcă toate</UiButton>
            </UiCard>
          )}
          {results.map((r) => {
            const tone = r.savings >= 40 ? "green" : r.savings >= 10 ? "amber" : "gray";
            const bar = r.savings >= 40 ? "bg-ui-green-fg" : r.savings >= 10 ? "bg-ui-amber-fg" : "bg-ui-t3";
            return (
              <UiCard key={r.name} className="overflow-hidden">
                <div className="flex flex-wrap items-center gap-3.5 p-3.5">
                  <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-ui-line bg-ui-bg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.url} alt={r.name} className="h-full w-full object-contain" />
                  </div>
                  <div className="min-w-0 flex-1 basis-[180px]">
                    <p className="truncate text-sm font-semibold text-ui-t1">{r.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {r.isAnimated && <UiBadge tone="purple">Animat · {r.pages} cadre</UiBadge>}
                      <UiBadge tone={tone}>-{r.savings}%</UiBadge>
                    </div>
                    <p className="mt-1.5 text-xs text-ui-t3">Original: <span className="text-ui-t1">{formatBytes(r.originalSize)}</span> · Comprimat: <b className="text-ui-green-fg">{formatBytes(r.compressedSize)}</b></p>
                  </div>
                  <a href={r.url} download={r.name.replace(/\.(webp|jpg|jpeg|png)$/i, `_q${quality}.webp`)} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-[9px] bg-ui-raised px-3.5 text-[13px] font-semibold text-ui-t1 no-underline hover:bg-ui-line">
                    <Download className="h-4 w-4" aria-hidden="true" />Descarcă
                  </a>
                </div>
                <div className="h-1 bg-ui-raised"><div className={`h-full transition-all ${bar}`} style={{ width: `${100 - r.savings}%` }} /></div>
              </UiCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
