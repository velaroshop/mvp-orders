"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, List, Search, X } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiButton from "@/components/ui-new/Button";
import { modules } from "./TutorialClassic";

const ALL_SECTIONS = modules.flatMap((m) => m.sections.map((s) => ({ moduleId: m.id, moduleTitle: m.shortTitle, section: s })));
const TOTAL_LESSONS = modules.reduce((acc, m) => acc + m.sections.reduce((a, s) => a + s.steps.length, 0), 0);

export default function TutorialNew() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [activeModuleId, setActiveModuleId] = useState(modules[0].id);
  const [activeSectionId, setActiveSectionId] = useState(modules[0].sections[0].id);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isAllowed = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user || !isAllowed) router.replace("/admin/orders");
  }, [status, session, isAllowed, router]);

  // Same search as the classic page: it matches lesson, section and module titles
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.toLowerCase();
    const results: { moduleId: string; moduleTitle: string; sectionId: string; sectionTitle: string; stepTitle: string }[] = [];
    for (const mod of modules) {
      for (const sec of mod.sections) {
        for (const step of sec.steps) {
          if (step.title.toLowerCase().includes(q) || sec.title.toLowerCase().includes(q) || mod.title.toLowerCase().includes(q)) {
            results.push({ moduleId: mod.id, moduleTitle: mod.shortTitle, sectionId: sec.id, sectionTitle: sec.title, stepTitle: step.title });
          }
        }
      }
    }
    return results;
  }, [searchQuery]);

  const activeModule = modules.find((m) => m.id === activeModuleId) ?? modules[0];
  const activeSection = activeModule.sections.find((s) => s.id === activeSectionId) ?? activeModule.sections[0];

  const navigateTo = (moduleId: string, sectionId: string) => {
    setActiveModuleId(moduleId);
    setActiveSectionId(sectionId);
    setSearchQuery("");
    setDrawerOpen(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (status === "loading" || !session?.user || !isAllowed) return null;

  const currentIdx = ALL_SECTIONS.findIndex((s) => s.section.id === activeSection.id);
  const prev = currentIdx > 0 ? ALL_SECTIONS[currentIdx - 1] : null;
  const next = currentIdx < ALL_SECTIONS.length - 1 ? ALL_SECTIONS[currentIdx + 1] : null;

  const nav = (
    <>
      <div className="relative border-b border-ui-line p-3">
        <Search className="pointer-events-none absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
        <input type="text" placeholder="Caută în tutorial…" aria-label="Caută în tutorial" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
          className="h-10 w-full rounded-[10px] border border-ui-line2 bg-ui-surface pl-10 pr-3 text-sm text-ui-t1 placeholder:text-ui-t3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent" />
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {searchResults !== null ? (
          searchResults.length === 0 ? (
            <p className="px-2 py-6 text-center text-[13px] text-ui-t3">Niciun rezultat</p>
          ) : (
            <div className="flex flex-col gap-0.5">
              {searchResults.map((r, i) => (
                <button key={i} type="button" onClick={() => navigateTo(r.moduleId, r.sectionId)} className="w-full rounded-[10px] px-3 py-2.5 text-left hover:bg-ui-raised">
                  <span className="block text-xs text-ui-t3">{r.moduleTitle} → {r.sectionTitle}</span>
                  <span className="text-sm text-ui-t1">{r.stepTitle}</span>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="flex flex-col gap-0.5">
            {modules.map((mod) => {
              const on = mod.id === activeModuleId;
              return (
                <div key={mod.id}>
                  <button type="button" aria-expanded={on} onClick={() => { setActiveModuleId(mod.id); setActiveSectionId(mod.sections[0].id); }}
                    className={`flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] font-semibold transition-colors ${on ? "bg-ui-accent-bg text-ui-accent-fg" : "text-ui-t2 hover:bg-ui-raised hover:text-ui-t1"}`}>
                    <span className="shrink-0 [&_svg]:h-4 [&_svg]:w-4">{mod.icon}</span>
                    <span className="min-w-0 flex-1 truncate">{mod.shortTitle}</span>
                    {mod.badge && <UiBadge tone="amber" className="!h-[18px] !px-[7px] !text-[10.5px]">{mod.badge}</UiBadge>}
                    <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-transform ${on ? "rotate-90" : ""}`} aria-hidden="true" />
                  </button>
                  {on && (
                    <div className="mb-1.5 ml-5 mt-0.5 flex flex-col gap-px border-l border-ui-line pl-2.5">
                      {mod.sections.map((sec) => (
                        <button key={sec.id} type="button" onClick={() => navigateTo(mod.id, sec.id)}
                          className={`rounded-lg px-2.5 py-1.5 text-left text-[13px] ${sec.id === activeSection.id ? "bg-ui-raised font-semibold text-ui-t1" : "text-ui-t2 hover:bg-ui-raised hover:text-ui-t1"}`}>
                          {sec.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="border-t border-ui-line px-3.5 py-2.5 text-center text-xs text-ui-t3">{TOTAL_LESSONS} lecții · v1.0</div>
    </>
  );

  return (
    <div className="mx-auto grid max-w-[1180px] grid-cols-1 items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* Contents: always visible on desktop, a full-screen panel on phones */}
      <aside className="sticky top-[72px] hidden max-h-[calc(100vh-96px)] flex-col overflow-hidden rounded-[14px] border border-ui-line bg-ui-surface lg:flex">{nav}</aside>

      <div className="lg:hidden">
        <UiButton onClick={() => setDrawerOpen(true)} className="w-full justify-start !h-11"><List className="h-4 w-4" aria-hidden="true" />Cuprins</UiButton>
      </div>
      {drawerOpen && (
        <div role="dialog" aria-modal="true" aria-label="Cuprins" className="fixed inset-0 z-50 flex flex-col bg-ui-bg text-ui-t1 lg:hidden">
          <div className="flex items-center justify-between border-b border-ui-line bg-ui-surface px-4 py-3">
            <b>Cuprins</b>
            <UiButton size="sm" onClick={() => setDrawerOpen(false)}><X className="h-4 w-4" aria-hidden="true" />Închide</UiButton>
          </div>
          <div className="flex min-h-0 flex-1 flex-col bg-ui-surface">{nav}</div>
        </div>
      )}

      <article className="min-w-0 rounded-[14px] border border-ui-line bg-ui-surface">
        <div className="flex flex-wrap items-center gap-2 border-b border-ui-line px-4 py-3 text-[13px] text-ui-t3 lg:px-6">
          <span>{activeModule.shortTitle}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <b className="font-semibold text-ui-t1">{activeSection.title}</b>
          <UiBadge tone="amber" className="ml-auto !h-5">BETA</UiBadge>
        </div>
        <div className="mx-auto flex max-w-[800px] flex-col gap-[18px] px-4 pb-8 pt-5 lg:px-8 lg:pt-7">
          <h1 className="text-[22px] font-bold tracking-tight text-ui-t1 lg:text-[26px]">{activeSection.title}</h1>
          {activeSection.steps.map((step, idx) => {
            const key = `${activeSection.id}-${idx}`;
            const open = collapsed[key] !== true; // open by default, as before
            return (
              <div key={key} className="overflow-hidden rounded-[14px] border border-ui-line bg-ui-bg">
                <button type="button" aria-expanded={open} onClick={() => setCollapsed((p) => ({ ...p, [key]: open }))} className="flex w-full items-center gap-3 px-[18px] py-3.5 text-left hover:bg-ui-raised">
                  <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-ui-accent-bg text-xs font-bold text-ui-accent-fg">{idx + 1}</span>
                  <span className={`flex-1 text-[15px] font-semibold ${open ? "text-ui-t1" : "text-ui-t2"}`}>{step.title}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-ui-t3 transition-transform ${open ? "" : "-rotate-90"}`} aria-hidden="true" />
                </button>
                {open && <div className="border-t border-ui-line px-[18px] pb-5 pt-4">{step.content}</div>}
              </div>
            );
          })}
          <div className="flex flex-wrap justify-between gap-3 border-t border-ui-line pt-[18px]">
            {prev ? (
              <button type="button" onClick={() => navigateTo(prev.moduleId, prev.section.id)} className="flex max-w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] text-ui-t2 hover:bg-ui-raised hover:text-ui-t1 sm:max-w-[48%]">
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{prev.section.title}</span>
              </button>
            ) : <span />}
            {next && (
              <button type="button" onClick={() => navigateTo(next.moduleId, next.section.id)} className="ml-auto flex max-w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-right text-[13.5px] text-ui-t2 hover:bg-ui-raised hover:text-ui-t1 sm:max-w-[48%]">
                <span>{next.section.title}</span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
