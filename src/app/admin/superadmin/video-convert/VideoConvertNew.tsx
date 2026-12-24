"use client";

import { useState, useRef, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import { Download, Film, Loader2 } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import {
  ACCEPTED_EXTENSIONS,
  DEFAULTS,
  MP4_LIMIT_BYTES,
  extensionOf,
  formatBytes,
  writeWebpFrames,
  type ConvertedFile,
  type OutputFormat,
} from "./VideoConvertClassic";

export default function VideoConvertNew() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [convertProgress, setConvertProgress] = useState(0);
  const [result, setResult] = useState<ConvertedFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Settings
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("webp");
  const [crf, setCrf] = useState(DEFAULTS.webp.crf);
  const [scale, setScale] = useState(DEFAULTS.webp.scale);
  const [fps, setFps] = useState(DEFAULTS.webp.fps);

  const ffmpegRef = useRef<FFmpeg | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user) router.replace("/admin/orders");
  }, [status, session, router]);

  // The COOP/COEP headers only take effect on a full page load: after a client-side navigation (menu link) the
  // page is not isolated and ffmpeg cannot start. Reload once; the flag prevents a loop if the headers are really missing.
  useEffect(() => {
    try {
      if (window.crossOriginIsolated) {
        sessionStorage.removeItem("video-convert-reloaded");
        return;
      }
      if (sessionStorage.getItem("video-convert-reloaded")) return;
      sessionStorage.setItem("video-convert-reloaded", "1");
    } catch {
      return;
    }
    window.location.reload();
  }, []);

  async function loadFFmpeg() {
    if (ffmpegRef.current) return ffmpegRef.current;
    setIsLoading(true);
    try {
      if (typeof SharedArrayBuffer === "undefined") {
        throw new Error("SharedArrayBuffer indisponibil — headerele COOP/COEP lipsesc pe această pagină.");
      }
      const ffmpeg = new FFmpeg();
      ffmpeg.on("progress", ({ progress }) => {
        // ffmpeg reports nonsense (negative or huge) when it cannot read the video's duration: ignore those values
        if (progress >= 0 && progress <= 1) setConvertProgress(Math.round(progress * 100));
      });
      const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
      });
      ffmpegRef.current = ffmpeg;
      return ffmpeg;
    } finally {
      setIsLoading(false);
    }
  }

  async function handleConvert() {
    if (!file) return;
    setError(null);
    setResult(null);
    setConvertProgress(0);
    setIsConverting(true);
    try {
      const ffmpeg = await loadFFmpeg();
      const inputExt = extensionOf(file.name) || "mp4";
      const written: string[] = [];
      let inputArgs: string[];
      let firstFrameInput: string[];
      if (inputExt === "webp") {
        const frames = await writeWebpFrames(ffmpeg, file, written);
        inputArgs = frames.inputArgs;
        firstFrameInput = ["-i", frames.firstFrame];
      } else {
        const inputFile = `input.${inputExt}`;
        await ffmpeg.writeFile(inputFile, await fetchFile(file));
        written.push(inputFile);
        inputArgs = ["-i", inputFile];
        firstFrameInput = inputArgs;
      }

      let outputFile: string;
      let mimeType: string;

      if (outputFormat === "webp") {
        // Animated WebP — works in <img> tags, ideal for upsells
        // libwebp quality: 0=worst, 100=best (opposite of CRF slider)
        const webpQuality = Math.round(90 - ((crf - 20) / 35) * 70); // 90 at crf=20, 20 at crf=55
        outputFile = "output.webp";
        mimeType = "image/webp";
        await ffmpeg.exec([
          ...inputArgs,
          "-c:v", "libwebp",
          "-loop", "0",
          "-quality", String(webpQuality),
          "-preset", "picture",
          "-vf", `scale=${scale}:-2,fps=${fps.toString()}`,
          "-an",
          outputFile,
        ]);
      } else {
        // MP4 (H.264, no sound) — plays everywhere in a <video> tag; this is what the video block of the own pages takes
        outputFile = "output.mp4";
        mimeType = "video/mp4";
        await ffmpeg.exec([
          ...inputArgs,
          "-c:v", "libx264",
          "-preset", "fast",
          "-crf", String(crf),
          "-profile:v", "main",
          "-level", "3.1",
          "-pix_fmt", "yuv420p",
          "-vf", `scale=${scale}:-2,fps=${fps.toString()}`,
          "-an",
          "-movflags", "+faststart",
          outputFile,
        ]);
      }

      const raw = await ffmpeg.readFile(outputFile);
      const blob = new Blob([raw instanceof Uint8Array ? raw.slice() : raw], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const ext = outputFormat === "webp" ? ".webp" : ".mp4";

      // Extract first frame as static WebP — same quality mapping as animated WebP
      const frameQuality = Math.round(90 - ((crf - 20) / 35) * 70);
      await ffmpeg.exec([
        ...firstFrameInput,
        "-vframes", "1",
        "-vf", `scale=${scale}:-2`,
        "-c:v", "webp",
        "-quality", String(frameQuality),
        "firstframe.webp",
      ]);
      const rawFrame = await ffmpeg.readFile("firstframe.webp");
      const frameBlob = new Blob([rawFrame instanceof Uint8Array ? rawFrame.slice() : rawFrame], { type: "image/webp" });
      const frameUrl = URL.createObjectURL(frameBlob);
      const baseName = file.name.replace(/\.[^.]+$/, "");

      // Free the memory of the in-browser file system (frames can be many)
      for (const name of [...written, outputFile, "firstframe.webp"]) {
        try {
          await ffmpeg.deleteFile(name);
        } catch {
          // already gone
        }
      }

      setResult({
        name: baseName + ext,
        originalSize: file.size,
        originalLabel: inputExt.toUpperCase(),
        convertedSize: blob.size,
        url,
        format: outputFormat,
        firstFrameUrl: frameUrl,
        firstFrameName: baseName + "-firstframe.webp",
      });
    } catch (err) {
      console.error("[VideoConvert] Error:", err);
      const msg = (err as { message?: string })?.message || String(err) || "Eroare necunoscută";
      setError(`Eroare: ${msg}`);
    } finally {
      setIsConverting(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const f = Array.from(e.dataTransfer.files).find((f) => ACCEPTED_EXTENSIONS.includes(extensionOf(f.name)));
    if (f) { setFile(f); setResult(null); setError(null); }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) { setFile(f); setResult(null); setError(null); }
  }

  // Each format starts from its own recommended settings
  function switchFormat(format: OutputFormat) {
    if (format === outputFormat) return;
    setOutputFormat(format);
    setScale(DEFAULTS[format].scale);
    setFps(DEFAULTS[format].fps);
    setCrf(DEFAULTS[format].crf);
    setResult(null);
  }

  const savings = result ? (1 - result.convertedSize / result.originalSize) * 100 : 0;

  if (status === "loading" || !session?.user) return null;

  const busy = isConverting || isLoading;
  const dl = "inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold no-underline";

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-4">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Convertor Video</h1>
        <p className="mt-1 text-sm text-ui-t2">Convertește MP4, MOV, WebM, GIF sau WebP animat în WebP animat (pentru upsell-uri) sau în MP4 mic, fără sunet (pentru blocul „Video” din paginile proprii).</p>
      </div>

      {/* Format toggle */}
      <div role="group" aria-label="Format de ieșire" className="grid grid-cols-2 gap-1.5 rounded-[14px] bg-ui-raised p-[5px]">
        {([["webp", "WebP animat", "funcționează în <img> · upsell-uri"], ["mp4", "MP4 video", "blocul „Video” · fișier mic, fără sunet"]] as const).map(([f, t, sub]) => (
          <button key={f} type="button" aria-pressed={outputFormat === f} onClick={() => switchFormat(f)}
            className={`rounded-[10px] px-2 py-3 text-center text-sm font-bold transition-colors ${outputFormat === f ? "bg-ui-accent text-white" : "text-ui-t2 hover:text-ui-t1"}`}>
            {t}<span className="mt-0.5 block text-xs font-normal opacity-85">{sub}</span>
          </button>
        ))}
      </div>

      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label={file ? "Schimbă fișierul" : "Alege un fișier video"}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInputRef.current?.click(); } }}
        className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed px-5 py-9 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent ${isDragging ? "border-ui-accent bg-ui-accent-bg" : file ? "border-ui-green-fg/60 bg-ui-surface" : "border-ui-line2 bg-ui-surface hover:border-ui-t3"}`}
      >
        <input ref={fileInputRef} type="file" accept="video/mp4,video/quicktime,video/webm,image/gif,image/webp,.mp4,.mov,.webm,.gif,.webp,.apng" className="hidden" aria-hidden="true" tabIndex={-1} onChange={handleFileChange} onClick={(e) => e.stopPropagation()} />
        <span className={`mb-1.5 grid h-[52px] w-[52px] place-items-center rounded-[14px] ${file ? "bg-ui-green-bg text-ui-green-fg" : "bg-ui-raised text-ui-t2"}`}><Film className="h-6 w-6" aria-hidden="true" /></span>
        {file ? (
          <>
            <b className="break-all text-[15px] text-ui-t1">{file.name}</b>
            <span className="text-[13px] text-ui-t3">{formatBytes(file.size)} · Click pentru a schimba fișierul</span>
          </>
        ) : (
          <>
            <b className="text-[15px] text-ui-t1">Trage un fișier MP4 / MOV / WebM / GIF / WebP animat aici</b>
            <span className="text-[13px] text-ui-t3">sau click pentru a selecta</span>
          </>
        )}
      </div>

      {/* Settings */}
      <UiCard className="flex flex-col gap-4 p-[18px]">
        <h2 className="text-[15px] font-bold text-ui-t1">Setări conversie</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <UiField label="Lățime (px)">
            <UiSelect value={scale} onChange={(e) => setScale(e.target.value)}>
              <option value="320">320px — micro</option>
              <option value="480">480px — mic</option>
              <option value="640">640px — mediu</option>
              <option value="960">960px — mare</option>
              <option value="1280">1280px — HD</option>
            </UiSelect>
          </UiField>
          <div className="min-w-0">
            <label htmlFor="vc-fps" className="mb-[5px] block text-[12.5px] font-semibold text-ui-t2">FPS: <span className="font-mono text-ui-accent-fg">{fps}</span></label>
            <input id="vc-fps" type="range" min={5} max={20} step={1} value={fps} onChange={(e) => setFps(Number(e.target.value))} className="mt-2 w-full accent-[var(--ui-accent)]" />
            <div className="mt-0.5 flex justify-between text-[11px] text-ui-t3"><span>5 fps</span><span>20 fps</span></div>
          </div>
          <div className="min-w-0">
            <label htmlFor="vc-crf" className="mb-[5px] block text-[12.5px] font-semibold text-ui-t2">Calitate: <span className="font-mono text-ui-accent-fg">{crf}</span></label>
            <input id="vc-crf" type="range" min={20} max={outputFormat === "mp4" ? 45 : 55} value={crf} onChange={(e) => setCrf(Number(e.target.value))} className="mt-2 w-full accent-[var(--ui-accent)]" />
            <div className="mt-0.5 flex justify-between text-[11px] text-ui-t3"><span>Mai bună</span><span>Mai mică</span></div>
          </div>
        </div>
        <p className="text-xs text-ui-t3">
          {outputFormat === "webp"
            ? "Pentru 4-5 sec la 100–400 KB: lățime 480–640px, FPS 8–15, calitate 35–45. WebP animat e mai mare decât WebM dar funcționează direct în upsell-uri."
            : "Pentru 4-5 sec sub 300 KB: lățime 480px, FPS 10–12, calitate 30–34 (mai mare = mai mic ca fișier). Blocul „Video” acceptă maximum 4 MB. Sunetul este eliminat automat."}
        </p>
      </UiCard>

      <UiButton variant="primary" size="lg" className="!h-[46px] w-full !text-[14.5px]" onClick={handleConvert} disabled={!file || busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {isLoading ? "Se încarcă ffmpeg.wasm (~30MB, o singură dată)..." : isConverting ? `Se convertește...${convertProgress > 0 ? ` ${convertProgress}%` : ""}` : `Convertește în ${outputFormat === "webp" ? "WebP animat" : "MP4"}`}
      </UiButton>

      {(isLoading || isConverting) && (
        <div className="h-2 overflow-hidden rounded bg-ui-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={isLoading ? undefined : convertProgress}>
          <i className="block h-full bg-ui-accent transition-[width]" style={{ width: isLoading ? "100%" : `${convertProgress}%` }} />
        </div>
      )}

      {error && <UiBanner tone="error">{error}</UiBanner>}

      {result && (
        <UiCard className="flex flex-col gap-4 p-[18px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-ui-t1">Rezultat</h2>
            <UiBadge tone={savings > 0 ? "green" : "red"}>{savings > 0 ? `-${savings.toFixed(1)}%` : `+${Math.abs(savings).toFixed(1)}%`}</UiBadge>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-ui-raised px-3 py-2.5"><p className="text-xs text-ui-t3">Original ({result.originalLabel})</p><p className="text-[17px] font-bold text-ui-t1">{formatBytes(result.originalSize)}</p></div>
            <div className="rounded-xl bg-ui-raised px-3 py-2.5"><p className="text-xs text-ui-t3">Convertit ({result.format === "webp" ? "WebP animat" : "MP4"})</p><p className="text-[17px] font-bold text-ui-t1">{formatBytes(result.convertedSize)}</p></div>
          </div>

          {result.format === "mp4" && result.convertedSize > MP4_LIMIT_BYTES && (
            <UiBanner tone="error">Prea mare pentru încărcare în blocul „Video” (maximum 4 MB). Coboară lățimea, FPS-ul sau mărește valoarea calității și convertește din nou.</UiBanner>
          )}

          {/* Preview: WebP as <img>, MP4 as <video> */}
          {result.format === "webp" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={result.url} alt="preview" className="w-full rounded-xl bg-black" />
          ) : (
            <video src={result.url} controls autoPlay loop muted className="w-full rounded-xl bg-black" />
          )}

          <a href={result.url} download={result.name} className={`${dl} bg-ui-ok text-white hover:bg-ui-ok-h`}><Download className="h-4 w-4" aria-hidden="true" />Descarcă {result.name}</a>

          <div className="flex flex-col gap-3 border-t border-ui-line pt-4">
            <p className="text-[11.5px] font-semibold uppercase tracking-[.06em] text-ui-t3">Primul cadru (WebP static)</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={result.firstFrameUrl} alt="First frame" className="w-full rounded-xl bg-black" />
            <a href={result.firstFrameUrl} download={result.firstFrameName} className={`${dl} bg-ui-raised text-ui-t1 hover:bg-ui-line`}><Download className="h-4 w-4" aria-hidden="true" />Descarcă {result.firstFrameName}</a>
          </div>
        </UiCard>
      )}
    </div>
  );
}
