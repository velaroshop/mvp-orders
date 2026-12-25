"use client";

import WhatsAppIcon from "../WhatsAppIcon";
import WhatsAppMediaList from "../WhatsAppMediaList";
import UiModal from "@/components/ui-new/Modal";
import type { WhatsAppInfo } from "../WhatsAppInfoModal";

interface Props {
  info: WhatsAppInfo | null;
  onClose: () => void;
}

/** What the customer did on WhatsApp (confirmed, wants another day, wants to change, wrote a message). */
export default function WhatsAppInfoModalNew({ info, onClose }: Props) {
  if (!info) return null;
  return (
    <UiModal
      size="md"
      onClose={onClose}
      title={info.title}
      icon={<WhatsAppIcon className="h-5 w-5" />}
      iconTone={info.color.includes("25D366") ? "green" : info.color.includes("fuchsia") ? "purple" : info.color.includes("cyan") ? "cyan" : "orange"}
    >
      {info.date && <p className="mb-3 text-xs text-ui-t3">{info.date}</p>}
      <p className="whitespace-pre-wrap break-words text-sm text-ui-t1">{info.message}</p>
      {info.mediaTarget && <WhatsAppMediaList target={info.mediaTarget} tone="dark" autoLoad />}
      {info.hint && <p className="mt-4 text-xs text-ui-t3">{info.hint}</p>}
    </UiModal>
  );
}
