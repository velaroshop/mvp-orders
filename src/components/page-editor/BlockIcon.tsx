"use client";

import { BadgePercent, CircleHelp, Code, Columns2, FileText, GalleryHorizontal, Gift, GitCommitVertical, Image as ImageIcon, LayoutGrid, ListChecks, ListOrdered, MessageSquareQuote, Minus, MoveVertical, PanelBottom, PanelTop, Play, Receipt, RectangleHorizontal, Scale, ShoppingBag, ShoppingCart, Store, Tags, ThumbsUp, Timer, Type, Undo2, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  topbar: PanelTop, topbar_timer: Timer, products: ShoppingBag, image: ImageIcon, text: Type, list: ListChecks, button: RectangleHorizontal, chips: Tags,
  price: BadgePercent, band: Minus, cards: LayoutGrid, steps: ListOrdered, comparison: Scale, timeline: GitCommitVertical, sticky_footer: PanelBottom,
  rich_text: FileText, reviews: MessageSquareQuote, fb_comments: ThumbsUp, faq: CircleHelp, gallery: GalleryHorizontal, before_after: Columns2, video: Play,
  spacer: MoveVertical, html: Code, form: ShoppingCart, refund_form: Undo2, shared_footer: PanelBottom, footer: PanelBottom, order_summary: Receipt,
  postsale_offer: Gift, store_cta: Store,
};

/** Line icon of a block type for the new interface; blocks without one keep their original character. */
export default function BlockIcon({ type, fallback }: { type: string; fallback?: string }) {
  const Icon = ICONS[type];
  return Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : <>{fallback ?? "?"}</>;
}
