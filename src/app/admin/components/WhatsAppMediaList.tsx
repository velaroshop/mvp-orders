"use client";

import { useEffect, useState } from "react";
import type { TargetKind, WhatsAppMediaItem } from "@/lib/whatsapp-media";

interface Props {
  target: { kind: TargetKind; id: string };
  tone?: "light" | "dark"; // light: white modal, dark: dark table
  compact?: boolean;
  autoLoad?: boolean; // load when shown (the modal), otherwise only when the button is pressed (lists)
}

// What a saved reply says the customer sent: an image ("📷 Imagine") and / or a voice note ("🎤 Mesaj vocal")
export function replyMediaKinds(reply?: string | null): { image: boolean; audio: boolean } {
  return { image: !!reply && reply.includes("📷"), audio: !!reply && reply.includes("🎤") };
}

export function replyHasMedia(reply?: string | null): boolean {
  const kinds = replyMediaKinds(reply);
  return kinds.image || kinds.audio;
}

/**
 * Images and voice notes a customer sent on WhatsApp, read live from Twilio when this is opened and streamed through our own route.
 * A voice note that cannot be heard or played gets a "Transcrie" button: it is transcribed only when somebody asks for it.
 */
export default function WhatsAppMediaList({ target, tone = "light", compact = false, autoLoad = false }: Props) {
  const [items, setItems] = useState<WhatsAppMediaItem[] | null>(null);
  const [loading, setLoading] = useState(autoLoad);
  const [loadError, setLoadError] = useState("");
  const [transcripts, setTranscripts] = useState<Record<string, string>>({});
  const [transcribing, setTranscribing] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function load() {
    setLoading(true);
    setLoadError("");
    fetch(`/api/whatsapp-media?kind=${target.kind}&id=${encodeURIComponent(target.id)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Nu s-au putut citi fișierele.");
        setItems(data.items ?? []);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Nu s-au putut citi fișierele."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (!autoLoad) return;
    let cancelled = false;
    fetch(`/api/whatsapp-media?kind=${target.kind}&id=${encodeURIComponent(target.id)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Nu s-au putut citi fișierele.");
        if (!cancelled) setItems(data.items ?? []);
      })
      .catch((err) => !cancelled && setLoadError(err instanceof Error ? err.message : "Nu s-au putut citi fișierele."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [autoLoad, target.kind, target.id]);

  const muted = tone === "light" ? "text-zinc-500" : "text-zinc-400";
  const textColor = tone === "light" ? "text-zinc-900" : "text-zinc-200";
  const box = tone === "light" ? "bg-zinc-100 border-zinc-200" : "bg-zinc-800 border-zinc-700";
  const link = tone === "light" ? "text-indigo-600" : "text-indigo-300";

  async function transcribe(item: WhatsAppMediaItem) {
    setTranscribing(item.transcribeUrl);
    setErrors((prev) => ({ ...prev, [item.transcribeUrl]: "" }));
    try {
      const res = await fetch(item.transcribeUrl, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.transcript) throw new Error(data.error || "Transcrierea nu a reușit.");
      setTranscripts((prev) => ({ ...prev, [item.transcribeUrl]: data.transcript }));
    } catch (err) {
      setErrors((prev) => ({ ...prev, [item.transcribeUrl]: err instanceof Error ? err.message : "Transcrierea nu a reușit." }));
    } finally {
      setTranscribing(null);
    }
  }

  const wrapper = compact ? "mt-1 space-y-1" : "mt-4 space-y-3";

  if (items === null) {
    return (
      <div className={wrapper} onClick={(e) => e.stopPropagation()}>
        {loading ? (
          <p className={`text-xs ${muted}`}>Se încarcă imaginile și audio de la Twilio…</p>
        ) : (
          <button type="button" onClick={load} className={`text-[11px] font-semibold underline underline-offset-2 ${link}`}>
            📎 Vezi imagini / audio
          </button>
        )}
        {loadError && <p className="text-xs text-red-500">{loadError}</p>}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className={`${wrapper} text-xs ${muted}`} onClick={(e) => e.stopPropagation()}>
        Nu s-au găsit imagini sau mesaje vocale la Twilio (poate au fost șterse de acolo).
      </p>
    );
  }

  const images = items.filter((m) => m.kind === "image");
  const voices = items.filter((m) => m.kind === "audio");

  return (
    <div className={wrapper} onClick={(e) => e.stopPropagation()}>
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((item) => (
            <a key={item.url} href={item.url} target="_blank" rel="noreferrer" title="Deschide imaginea">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt="Imagine trimisă de client"
                loading="lazy"
                className={`${compact ? "h-12 w-12" : "h-28 w-28"} rounded-md border object-cover ${tone === "light" ? "border-zinc-200" : "border-zinc-700"}`}
              />
            </a>
          ))}
        </div>
      )}

      {voices.map((item) => {
        const transcript = transcripts[item.transcribeUrl];
        return (
          <div key={item.url} className={`rounded-md border ${compact ? "p-1.5" : "p-3"} ${box}`}>
            <div className="flex flex-wrap items-center gap-2">
              <audio controls preload="none" src={item.url} className={compact ? "h-7 w-44" : "h-9 w-full max-w-xs"} />
              {!transcript && (
                <button
                  type="button"
                  disabled={transcribing === item.transcribeUrl}
                  onClick={() => transcribe(item)}
                  className={`text-[11px] font-semibold underline underline-offset-2 disabled:opacity-60 ${link}`}
                  title="Folosește dacă mesajul nu se aude sau nu poate fi redat"
                >
                  {transcribing === item.transcribeUrl ? "Se transcrie…" : "Nu se aude? Transcrie"}
                </button>
              )}
            </div>
            {transcript && (
              <p className={`mt-2 text-sm whitespace-pre-wrap break-words ${textColor}`}>
                <span className={`block text-[10px] uppercase tracking-wide ${muted}`}>Transcriere</span>
                {transcript}
              </p>
            )}
            {errors[item.transcribeUrl] && <p className="mt-1 text-xs text-red-500">{errors[item.transcribeUrl]}</p>}
          </div>
        );
      })}
    </div>
  );
}
