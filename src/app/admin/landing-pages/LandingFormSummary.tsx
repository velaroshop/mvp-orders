"use client";

import UiBadge from "@/components/ui-new/Badge";

const num = (v: string | number) => {
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const rf = (n: number, d = 2) => n.toLocaleString("ro-RO", { minimumFractionDigits: d, maximumFractionDigits: d });

/** Plain summary of the three offers, live while the form is filled. Not the look of the real widget. */
export default function LandingFormSummary({ headings, numerals, prices, free, srp, shipping, discountType, buttonText, preselected, quantities }: {
  headings: string[]; numerals: string[]; prices: (string | number)[]; free: boolean[]; srp: string | number; shipping: string | number; discountType: "percent" | "amount"; buttonText: string;
  /** Edit form only: the offer chosen by default (offer_1..3) and the pieces in each offer */
  preselected?: string; quantities?: (string | number)[];
}) {
  const srpN = num(srp);
  const shipN = num(shipping);
  return (
    <aside className="lg:sticky lg:top-20 lg:self-start">
      <div className="rounded-[14px] border border-ui-line bg-ui-surface px-[18px] py-4">
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ui-t3">Rezumat oferte</div>
        <p className="mb-2.5 text-[12.5px] text-ui-t3">Se actualizează pe măsură ce completezi. Nu e aspectul real al widget-ului.</p>
        {[0, 1, 2].map((i) => {
          const price = num(prices[i]);
          const pct = srpN && srpN > 0 && price && price > 0 ? Math.round(((srpN - price) / srpN) * 100) : null;
          const amt = srpN && srpN > 0 && price && price > 0 ? Math.round(srpN - price) : null;
          const over = !!srpN && srpN > 0 && price !== null && price > srpN;
          const discount = discountType === "percent" ? pct : amt;
          return (
            <div key={i} className="border-b border-ui-line py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <b className="text-ui-t1">{headings[i] || "—"}</b>
                  {preselected === `offer_${i + 1}` && <UiBadge tone="blue" className="ml-2 !h-[19px] !text-[11px]">Preselectată</UiBadge>}
                  <div className="text-[12.5px] text-ui-t3">{numerals[i] || "—"}{quantities ? ` · ${quantities[i] || i + 1} buc` : ""}</div>
                </div>
                <div className="shrink-0 text-base font-bold tabular-nums text-ui-t1">{price !== null ? `${rf(price, 0)} lei` : "—"}</div>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {discount !== null && discount > 0 && <UiBadge tone="green" className="!h-5 !text-[11.5px]">{discountType === "percent" ? `-${pct}%` : `-${amt} lei`} față de SRP</UiBadge>}
                {over && <UiBadge tone="red" className="!h-5 !text-[11.5px]">Peste SRP</UiBadge>}
                <UiBadge tone={free[i] ? "cyan" : "gray"} className="!h-5 !text-[11.5px]">{free[i] ? "Transport gratuit" : shipN !== null ? `+ ${rf(shipN)} lei livrare` : "Livrare necompletată"}</UiBadge>
              </div>
            </div>
          );
        })}
        <div className="pt-2.5">
          <div className="text-[12.5px] text-ui-t3">Text buton</div>
          <div className="font-semibold text-ui-t1">{buttonText || "—"}</div>
        </div>
      </div>
    </aside>
  );
}
