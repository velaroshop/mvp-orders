"use client";

import { useEffect } from "react";
import WhatsAppIcon from "./WhatsAppIcon";
import WhatsAppMediaList from "./WhatsAppMediaList";
import type { TargetKind } from "@/lib/whatsapp-media";

export interface WhatsAppInfo {
  title: string;
  color: string; // Tailwind text color class, same as the icon in the list
  date?: string;
  message: string;
  hint?: string;
  mediaTarget?: { kind: TargetKind; id: string }; // the order or partial order whose images and voice notes are shown
}

interface WhatsAppInfoModalProps {
  info: WhatsAppInfo | null;
  onClose: () => void;
}

export default function WhatsAppInfoModal({ info, onClose }: WhatsAppInfoModalProps) {
  useEffect(() => {
    if (!info) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [info, onClose]);

  if (!info) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-white rounded-lg shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="bg-zinc-900 text-white px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <span className={info.color}>
              <WhatsAppIcon className="w-5 h-5" />
            </span>
            {info.title}
          </h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white" aria-label="Închide">
            ✕
          </button>
        </div>
        <div className="p-6">
          {info.date && <p className="text-xs text-zinc-500 mb-3">{info.date}</p>}
          <p className="text-sm text-zinc-900 whitespace-pre-wrap break-words">{info.message}</p>
          {info.mediaTarget && <WhatsAppMediaList target={info.mediaTarget} tone="light" autoLoad />}
          {info.hint && <p className="mt-4 text-xs text-zinc-500">{info.hint}</p>}
        </div>
      </div>
    </div>
  );
}
