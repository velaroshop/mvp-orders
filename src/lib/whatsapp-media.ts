// Images and voice notes that customers send on WhatsApp (Twilio), read live from Twilio.
// Nothing is saved here: when somebody opens the reply of an order or partial order, Twilio is asked for the images and voice
// notes that the customer's phone sent in the window of that conversation, and every file is streamed through our own route
// (never the Twilio link). Voice notes are transcribed only when somebody presses the button, and the text is not stored.

import crypto from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase";

const TWILIO_API = "https://api.twilio.com/2010-04-01";
const MAX_MESSAGES = 100; // messages read from Twilio for one customer and window
const MAX_MESSAGES_WITH_MEDIA = 20;
const FALLBACK_WINDOW_MS = 5 * 86400000; // when the confirmation message time is unknown
const REPLY_GRACE_MS = 5 * 60000; // the reply time is saved a moment after the message arrives
const TRANSCRIBE_MAX_BYTES = 24 * 1024 * 1024; // the transcription API accepts files up to 25 MB

export type TargetKind = "order" | "partial";
export type WhatsAppMediaKind = "image" | "audio";

export interface WhatsAppMediaItem {
  kind: WhatsAppMediaKind;
  url: string; // streams the file through our route
  transcribeUrl: string; // audio only
  sentAt: string | null;
}

export function mediaKind(contentType: string): WhatsAppMediaKind | null {
  if (contentType.startsWith("image/")) return "image";
  if (contentType.startsWith("audio/")) return "audio";
  return null; // video and documents are not shown
}

export function twilioAuthHeader(): string | null {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return null;
  return `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`;
}

/** "0712345678" / "40712345678" / "+40712345678" -> "+40712345678"; null when it is not a Romanian mobile number */
export function toE164(phone: string): string | null {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (/^07\d{8}$/.test(digits)) return `+40${digits.slice(1)}`;
  if (/^407\d{8}$/.test(digits)) return `+${digits}`;
  return null;
}

// ---- Who may open what -------------------------------------------------------

export interface MediaTarget {
  organizationId: string;
  phone: string;
  sentAt: string | null;
  replyAt: string | null;
}

export async function loadTarget(kind: TargetKind, id: string): Promise<MediaTarget | null> {
  const { data } = await supabaseAdmin
    .from(kind === "order" ? "orders" : "partial_orders")
    .select("organization_id, phone, whatsapp_sent_at, whatsapp_reply_at")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return {
    organizationId: data.organization_id,
    phone: data.phone,
    sentAt: data.whatsapp_sent_at ?? null,
    replyAt: data.whatsapp_reply_at ?? null,
  };
}

function secret(): string {
  return process.env.NEXTAUTH_SECRET || process.env.TWILIO_AUTH_TOKEN || "";
}

/** Proves that a file link was handed out by a lookup of an order the user may open (so a link cannot be made up). */
export function signMedia(kind: TargetKind, id: string, messageSid: string, mediaSid: string): string {
  return crypto.createHmac("sha256", secret()).update(`${kind}|${id}|${messageSid}|${mediaSid}`).digest("hex").slice(0, 32);
}

export function validMediaSignature(kind: TargetKind, id: string, messageSid: string, mediaSid: string, token: string): boolean {
  if (!secret() || !token) return false;
  const expected = Buffer.from(signMedia(kind, id, messageSid, mediaSid));
  const given = Buffer.from(token);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

// ---- Reading Twilio ----------------------------------------------------------

interface TwilioMessage {
  sid: string;
  direction: string;
  num_media: string;
  date_sent: string | null;
  date_created: string;
  subresource_uris: { media: string };
}

interface TwilioMedia {
  sid: string;
  content_type: string;
}

/** Images and voice notes sent from the customer's phone between the confirmation message and the last reply. */
export async function listCustomerMedia(kind: TargetKind, id: string, target: MediaTarget): Promise<WhatsAppMediaItem[]> {
  const auth = twilioAuthHeader();
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const e164 = toE164(target.phone);
  if (!auth || !accountSid || !e164) return [];

  const to = target.replyAt ? new Date(new Date(target.replyAt).getTime() + REPLY_GRACE_MS) : new Date();
  const from = target.sentAt ? new Date(target.sentAt) : new Date(to.getTime() - FALLBACK_WINDOW_MS);
  const day = (d: Date) => d.toISOString().slice(0, 10);

  // Twilio filters by day; the exact window is applied below
  const qs = new URLSearchParams({ From: `whatsapp:${e164}`, PageSize: String(MAX_MESSAGES) });
  qs.set("DateSent>", day(new Date(from.getTime() - 86400000)));
  qs.set("DateSent<", day(new Date(to.getTime() + 86400000)));

  const response = await fetch(`${TWILIO_API}/Accounts/${accountSid}/Messages.json?${qs}`, { headers: { Authorization: auth }, cache: "no-store" });
  if (!response.ok) throw new Error(`Twilio a răspuns cu ${response.status}.`);
  const json = (await response.json()) as { messages?: TwilioMessage[] };

  const messages = (json.messages ?? [])
    .filter((m) => m.direction === "inbound" && Number(m.num_media) > 0)
    .filter((m) => {
      const sent = new Date(m.date_sent || m.date_created).getTime();
      return sent >= from.getTime() - REPLY_GRACE_MS && sent <= to.getTime();
    })
    .sort((a, b) => new Date(a.date_sent || a.date_created).getTime() - new Date(b.date_sent || b.date_created).getTime())
    .slice(0, MAX_MESSAGES_WITH_MEDIA);

  const lists = await Promise.all(
    messages.map(async (m) => {
      const res = await fetch(`https://api.twilio.com${m.subresource_uris.media}`, { headers: { Authorization: auth }, cache: "no-store" });
      if (!res.ok) return [];
      const media = (await res.json()) as { media_list?: TwilioMedia[] };
      return (media.media_list ?? []).flatMap((item) => {
        const k = mediaKind(item.content_type);
        if (!k) return [];
        const query = new URLSearchParams({ kind, id, m: m.sid, s: item.sid, t: signMedia(kind, id, m.sid, item.sid) }).toString();
        return [{
          kind: k,
          url: `/api/whatsapp-media/file?${query}`,
          transcribeUrl: `/api/whatsapp-media/transcribe?${query}`,
          sentAt: m.date_sent || m.date_created,
        } satisfies WhatsAppMediaItem];
      });
    }),
  );
  return lists.flat();
}

/** The file at Twilio; `range` is passed on so the voice note player can seek. */
export async function fetchTwilioMedia(messageSid: string, mediaSid: string, range?: string | null): Promise<Response | null> {
  const auth = twilioAuthHeader();
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  if (!auth || !accountSid) return null;
  const headers: Record<string, string> = { Authorization: auth };
  if (range) headers.Range = range;
  return fetch(`${TWILIO_API}/Accounts/${accountSid}/Messages/${encodeURIComponent(messageSid)}/Media/${encodeURIComponent(mediaSid)}`, {
    headers,
    redirect: "follow",
  });
}

/** Transcribes one voice note. Throws an Error with a message that can be shown. */
export async function transcribeVoice(messageSid: string, mediaSid: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Transcrierea nu este configurată (lipsește cheia OpenAI).");

  const file = await fetchTwilioMedia(messageSid, mediaSid);
  if (!file) throw new Error("Twilio nu este configurat.");
  if (!file.ok) throw new Error("Fișierul nu mai poate fi citit de la Twilio.");
  const contentType = (file.headers.get("content-type") || "audio/ogg").split(";")[0];
  if (mediaKind(contentType) !== "audio") throw new Error("Doar mesajele vocale se pot transcrie.");
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength > TRANSCRIBE_MAX_BYTES) throw new Error("Mesajul vocal este prea lung pentru transcriere.");

  const extension = contentType.includes("mpeg") ? "mp3" : contentType.includes("mp4") || contentType.includes("aac") ? "m4a" : "ogg";
  const form = new FormData();
  form.append("file", new Blob([buffer], { type: contentType }), `voice.${extension}`);
  form.append("model", process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-transcribe");
  form.append("language", "ro");

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  const json = (await response.json().catch(() => null)) as { text?: string; error?: { message?: string } } | null;
  if (!response.ok || !json?.text) {
    console.error("[WhatsApp Media] Transcription failed:", json?.error?.message || response.status);
    throw new Error("Transcrierea nu a reușit. Încearcă din nou.");
  }
  return json.text.trim();
}

/** The target, only when it belongs to the organization of the user. */
export async function authorizedTarget(kind: string | null, id: string | null, organizationId: string | undefined): Promise<{ kind: TargetKind; id: string; target: MediaTarget } | null> {
  if ((kind !== "order" && kind !== "partial") || !id || !organizationId) return null;
  const target = await loadTarget(kind, id);
  return target && target.organizationId === organizationId ? { kind, id, target } : null;
}
