"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import UgcPanel from "./UgcPanel";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch { /* silent */ }
    ta.remove();
  }
}

export default function UgcGeneratorPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [product, setProduct] = useState("");
  const [problem, setProblem] = useState("");
  const [audience, setAudience] = useState("");
  const [location, setLocation] = useState("");
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sessionUser = session?.user as { activeRole?: string; isSuperadminOrg?: boolean } | undefined;
  const isSuperadmin = sessionUser?.activeRole === "owner" && sessionUser?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperadmin) router.replace("/admin/orders");
  }, [status, isSuperadmin, router]);

  if (status === "loading" || !isSuperadmin) return null;

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2200);
  }

  return (
    <div className="fp-root">
      <style>{`
        @import url('https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap');
        .fp-root {
          --bg: #050807;
          --surface: #0b110e;
          --border: rgba(255,255,255,0.12);
          --green: #00a852;
          --green-bright: #00d46a;
          --green-soft: rgba(0,192,96,0.15);
          --indigo: #4f46e5;
          --indigo-bright: #6366f1;
          --text: #ffffff;
          --muted: rgba(255,255,255,0.7);
          --dim: rgba(255,255,255,0.5);
          --warn: #f87171;
          font-family: 'Satoshi', system-ui, -apple-system, sans-serif;
          background: var(--bg);
          color: var(--text);
          min-height: 100%;
          padding: 28px 20px 60px;
        }
        .fp-wrap { max-width: 980px; margin: 0 auto; }
        .fp-brand { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; }
        .fp-logo { width: 32px; height: 32px; border-radius: 8px; background: var(--indigo-bright); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; box-shadow: 0 6px 18px rgba(79,70,229,0.4); }
        .fp-brand b { font-size: 14px; display: block; line-height: 1.1; }
        .fp-brand small { font-size: 10px; color: var(--dim); }
        .fp-eyebrow { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--green-bright); }
        .fp-h1 { font-size: 34px; font-weight: 900; line-height: 1.1; margin: 8px 0 10px; }
        .fp-lead { color: var(--muted); font-size: 16px; max-width: 640px; line-height: 1.5; }
        .fp-ctx { margin-top: 20px; }
        .fp-ctx-grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; margin-top: 8px; }
        .fp-ctx-grid input, .fp-input, .fp-select, .fp-textarea { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; color: var(--text); font: 500 14px 'Satoshi', sans-serif; outline: none; width: 100%; }
        .fp-ctx-grid input:focus, .fp-input:focus, .fp-select:focus, .fp-textarea:focus { border-color: var(--indigo-bright); }
        .fp-ctx-grid input::placeholder, .fp-textarea::placeholder { color: var(--dim); }
        .fp-textarea { resize: vertical; min-height: 84px; line-height: 1.5; }
        .fp-tabs { display: inline-flex; flex-wrap: wrap; gap: 6px; margin: 22px 0 18px; padding: 4px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); }
        .fp-tab { border: 0; background: transparent; color: var(--muted); font: 700 13px 'Satoshi', sans-serif; padding: 9px 16px; border-radius: 999px; cursor: pointer; }
        .fp-tab.active { background: var(--indigo); color: #fff; }
        .fp-q { margin-bottom: 22px; }
        .fp-q h3 { font-size: 15px; font-weight: 700; margin-bottom: 10px; }
        .fp-q h3 span { color: var(--green-bright); margin-right: 8px; }
        .fp-grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; }
        .fp-opt { text-align: left; background: var(--surface); border: 2px solid var(--border); border-radius: 14px; padding: 14px 16px; color: var(--text); cursor: pointer; font-family: inherit; transition: border-color .15s, background .15s; }
        .fp-opt:hover { border-color: rgba(0,192,96,0.45); }
        .fp-opt.sel { border-color: var(--green-bright); background: var(--green-soft); }
        .fp-opt b { display: block; font-size: 15px; }
        .fp-opt small { display: block; margin-top: 3px; color: var(--muted); font-size: 12px; }
        .fp-actions { display: flex; gap: 10px; flex-wrap: wrap; margin: 6px 0 26px; }
        .fp-btn { display: inline-flex; align-items: center; gap: 8px; font: 700 14px 'Satoshi', sans-serif; padding: 11px 20px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: var(--text); cursor: pointer; }
        .fp-btn.primary { background: var(--indigo); border-color: var(--indigo); }
        .fp-btn.primary:hover { background: var(--indigo-bright); }
        .fp-btn:hover { border-color: var(--green-bright); }
        .fp-banner { border: 1px solid rgba(0,192,96,0.55); background: var(--green-soft); border-radius: 16px; padding: 16px 18px; margin-bottom: 16px; }
        .fp-banner h4 { font-size: 16px; margin: 4px 0 6px; }
        .fp-banner p { color: var(--muted); font-size: 14px; line-height: 1.5; }
        .fp-card { background: var(--surface); border: 1px solid var(--border); border-radius: 18px; padding: 18px; margin-bottom: 12px; }
        .fp-card-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
        .fp-num { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--green-bright); }
        .fp-title { font-size: 20px; font-weight: 900; margin-top: 2px; }
        .fp-mini { border: 1px solid var(--border); background: transparent; color: var(--text); font: 700 12px 'Satoshi', sans-serif; padding: 7px 12px; border-radius: 999px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; flex-shrink: 0; }
        .fp-mini:hover { border-color: var(--indigo-bright); color: #c7d2fe; }
        .fp-mini.prompt { background: var(--indigo); border-color: var(--indigo); }
        .fp-mini.prompt:hover { background: var(--indigo-bright); color: #fff; }
        .fp-card-btns { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
        .fp-chips { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 8px; margin: 14px 0; }
        .fp-chip { border: 1px solid var(--border); border-radius: 12px; padding: 9px 11px; }
        .fp-chip.new { border-color: rgba(99,102,241,0.7); background: rgba(79,70,229,0.14); }
        .fp-chip small { display: block; font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--dim); }
        .fp-chip strong { font-size: 13px; }
        .fp-why { color: var(--muted); font-size: 14px; line-height: 1.5; }
        .fp-why b { color: #fff; }
        .fp-tip { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border); font-size: 13px; color: var(--muted); }
        .fp-tip b { color: var(--green-bright); }
        .fp-matrix { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; }
        .fp-col-head { margin-bottom: 8px; }
        .fp-col-head small { display: block; font-size: 10px; color: var(--dim); letter-spacing: 0.08em; }
        .fp-col-head strong { font-size: 14px; }
        .fp-tile { width: 100%; text-align: left; display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 6px; padding: 9px 11px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 500 13px 'Satoshi', sans-serif; cursor: pointer; }
        .fp-tile:hover { border-color: rgba(0,192,96,0.45); }
        .fp-tile.picked { border-color: var(--green-bright); background: var(--green-soft); font-weight: 700; }
        .fp-b26 { font-size: 9px; font-weight: 700; color: #c7d2fe; background: rgba(79,70,229,0.4); padding: 2px 6px; border-radius: 999px; flex-shrink: 0; }
        .fp-remix { margin: 18px 0 14px; padding: 16px 18px; border: 1px solid rgba(0,192,96,0.55); background: var(--green-soft); border-radius: 16px; }
        .fp-remix div { font-size: 18px; font-weight: 900; margin-top: 4px; line-height: 1.4; }
        .fp-row { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; margin-top: 10px; }
        .fp-field label { display: block; font-size: 11px; color: var(--dim); margin-bottom: 4px; }
        .fp-check { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); padding-top: 22px; }
        .fp-note { font-size: 13px; color: var(--muted); line-height: 1.5; margin-top: 10px; }
        .fp-note b { color: #fff; }
        .fp-counter { font-size: 12px; color: var(--dim); margin-top: 6px; }
        .fp-counter.bad { color: var(--warn); font-weight: 700; }
        .fp-ideas { margin-top: 8px; display: grid; gap: 6px; }
        .fp-idea { text-align: left; background: transparent; border: 1px dashed var(--border); border-radius: 10px; color: var(--muted); font: 500 13px 'Satoshi', sans-serif; padding: 8px 10px; cursor: pointer; }
        .fp-idea:hover { border-color: var(--green-bright); color: #fff; }
        .fp-out { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 12px; }
        .fp-details { margin-top: 10px; }
        .fp-details summary { cursor: pointer; font-size: 12px; color: var(--muted); }
        .fp-pre { margin-top: 8px; max-height: 320px; overflow: auto; background: #020403; border: 1px solid var(--border); border-radius: 10px; padding: 12px; font: 12px/1.5 ui-monospace, Menlo, monospace; color: rgba(255,255,255,0.8); white-space: pre-wrap; word-break: break-word; }
        .fp-toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); background: var(--green); color: #fff; font-weight: 700; font-size: 13px; padding: 10px 18px; border-radius: 999px; z-index: 50; }
        @media (max-width: 760px) {
          .fp-grid, .fp-chips, .fp-matrix, .fp-row { grid-template-columns: 1fr 1fr; }
          .fp-ctx-grid { grid-template-columns: 1fr; }
          .fp-h1 { font-size: 26px; }
        }
        @media (max-width: 480px) {
          .fp-grid, .fp-row { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="fp-wrap">
        <div className="fp-brand">
          <div className="fp-logo">E</div>
          <div>
            <b>EMS</b>
            <small>Ecom Made Simple</small>
          </div>
        </div>

        <div className="fp-eyebrow">Tool intern</div>
        <h1 className="fp-h1">Generator UGC</h1>
        <p className="fp-lead">
          Prompturi realiste pentru clipuri UGC cu un om care vorbește despre produs, pentru OmniFlash (Flow) sau MAGI-2.
          Completezi produsul, alegi cum se filmează și scrii replicile; promptul, negative-ul și setările se copiază gata de lipit.
        </p>

        <div className="fp-ctx">
          <div className="fp-eyebrow">Produsul</div>
          <div className="fp-ctx-grid">
            <input value={product} onChange={(e) => setProduct(e.target.value)} placeholder="Produs (ex: SlimGel)" />
            <input value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="Problema pe care o rezolvă" />
            <input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Publicul (ex: femei 45+, rural)" />
          </div>
        </div>

        <div style={{ marginTop: 22 }}>
          <UgcPanel
            product={product}
            problem={problem}
            audience={audience}
            location={location}
            onLocation={setLocation}
            copy={(text, message) => {
              copyText(text);
              showToast(message);
            }}
          />
        </div>
      </div>

      {toast && <div className="fp-toast">{toast}</div>}
    </div>
  );
}
