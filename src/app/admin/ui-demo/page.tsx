"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import UiButton from "@/components/ui-new/Button";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiCard from "@/components/ui-new/Card";
import UiInput from "@/components/ui-new/Input";
import UiKpiTile from "@/components/ui-new/KpiTile";
import UiSegmented from "@/components/ui-new/Segmented";
import UiSwitch from "@/components/ui-new/Switch";

const TONES: UiTone[] = ["accent", "green", "blue", "cyan", "purple", "orange", "amber", "red", "gray"];

/**
 * Internal page (superadmin only) where the shared components of the new interface are checked in light and dark.
 * It carries its own data-ui="new" so it works for any organization; nothing else in the app uses these components yet.
 */
export default function UiDemoPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [on, setOn] = useState(true);
  const [preset, setPreset] = useState("azi");
  const [email, setEmail] = useState("nu-e-email");

  const isAllowed = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isAllowed) router.replace("/admin/orders");
  }, [status, isAllowed, router]);

  if (status === "loading" || !isAllowed) return null;

  return (
    <div data-ui="new" data-theme={theme} className="-m-4 min-h-screen bg-ui-bg p-4 text-ui-t1 lg:-m-8 lg:p-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight">Componente UI nou</h1>
            <p className="mt-1 max-w-[70ch] text-ui-t2">Pagină internă, doar pentru superadmin: aici verific componentele comune în light și dark înainte să le folosesc în pagini.</p>
          </div>
          <UiSegmented
            label="Temă"
            value={theme}
            onChange={setTheme}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]}
          />
        </div>

        <UiCard className="flex flex-col gap-4 p-[18px]">
          <h2 className="text-[17px] font-bold">Butoane</h2>
          <div className="flex flex-wrap gap-2.5">
            <UiButton variant="primary">Principal</UiButton>
            <UiButton variant="secondary">Secundar</UiButton>
            <UiButton variant="success">Confirmă</UiButton>
            <UiButton variant="danger">Șterge</UiButton>
            <UiButton variant="soft-danger">Suspendă</UiButton>
            <UiButton variant="ghost">Anulează</UiButton>
            <UiButton variant="primary" loading>Se salvează…</UiButton>
            <UiButton variant="primary" disabled>Dezactivat</UiButton>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <UiButton variant="primary" size="sm">Mic</UiButton>
            <UiButton variant="primary" size="md">Mediu</UiButton>
            <UiButton variant="primary" size="lg">Mare</UiButton>
          </div>
        </UiCard>

        <UiCard className="flex flex-col gap-4 p-[18px]">
          <h2 className="text-[17px] font-bold">Insigne</h2>
          <div className="flex flex-wrap gap-2.5">
            {TONES.map((t) => <UiBadge key={t} tone={t} dot>{t}</UiBadge>)}
          </div>
        </UiCard>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <UiKpiTile label="Venituri" value="12.480 lei" note="față de ieri +8%" valueClassName="text-ui-green-fg" />
          <UiKpiTile label="Comenzi" value="86" note="din care 12 în coadă" />
          <UiKpiTile label="Rată retur" value="17,7%" valueClassName="text-ui-amber-fg" />
        </div>

        <UiCard className="flex flex-col gap-4 p-[18px]">
          <h2 className="text-[17px] font-bold">Câmpuri și comutatoare</h2>
          <div className="max-w-sm">
            <label htmlFor="demo-email" className="mb-1.5 block text-[12.5px] font-semibold text-ui-t2">Email</label>
            <UiInput id="demo-email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!email.includes("@")} />
            {!email.includes("@") && <p className="mt-1.5 text-xs text-ui-red-fg">Adresa de email nu este validă.</p>}
          </div>
          <UiSwitch checked={on} onChange={setOn}>Notificări pe email {on ? "pornite" : "oprite"}</UiSwitch>
          <UiSegmented
            label="Perioadă"
            value={preset}
            onChange={setPreset}
            options={[{ value: "azi", label: "Azi" }, { value: "ieri", label: "Ieri" }, { value: "luna", label: "Luna" }]}
          />
        </UiCard>
      </div>
    </div>
  );
}
