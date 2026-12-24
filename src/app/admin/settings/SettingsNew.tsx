"use client";

import { ReactNode, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Clock, ShieldCheck, TriangleAlert } from "lucide-react";
import { vatConfirmationPhrase, vatConfirmationMatches } from "@/lib/vat-confirmation";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiSwitch from "@/components/ui-new/Switch";

type Msg = { type: "success" | "error"; text: string } | null;

function Message({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return <UiBanner tone={msg.type === "success" ? "success" : "error"}>{msg.text}</UiBanner>;
}

function Section({ id, title, description, children }: { id?: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <UiCard id={id} className="scroll-mt-24 space-y-4 p-5 sm:p-6">
      <div>
        <h2 className="text-base font-bold text-ui-t1">{title}</h2>
        {description && <p className="mt-1 text-[13px] text-ui-t3">{description}</p>}
      </div>
      {children}
    </UiCard>
  );
}

export default function SettingsNew() {
  const { data: session } = useSession();
  const isOwner = (session?.user as { activeRole?: string } | undefined)?.activeRole === "owner";
  const isSuperadmin = isOwner && (session?.user as { isSuperadminOrg?: boolean } | undefined)?.isSuperadminOrg === true;

  const [helpshipClientId, setHelpshipClientId] = useState("");
  const [helpshipClientSecret, setHelpshipClientSecret] = useState("");
  const [hasExistingSecret, setHasExistingSecret] = useState(false);
  const [vatEnabled, setVatEnabled] = useState(false);
  const [vatLoaded, setVatLoaded] = useState(false);
  const [vatDialogOpen, setVatDialogOpen] = useState(false);
  const [vatTarget, setVatTarget] = useState(false);
  const [vatConfirmText, setVatConfirmText] = useState("");
  const [vatDialogError, setVatDialogError] = useState<string | null>(null);
  const [isSavingCredentials, setIsSavingCredentials] = useState(false);
  const [isSavingVat, setIsSavingVat] = useState(false);
  const [vatMessage, setVatMessage] = useState<Msg>(null);
  const [isValidatingCredentials, setIsValidatingCredentials] = useState(false);
  const [credentialsMessage, setCredentialsMessage] = useState<Msg>(null);
  const [validationStatus, setValidationStatus] = useState<"valid" | "invalid" | null>(null);
  // Meta Ads Dashboard
  const [metaAdsToken, setMetaAdsToken] = useState("");
  const [hasExistingMetaAdsToken, setHasExistingMetaAdsToken] = useState(false);
  const [metaAdsAccountId, setMetaAdsAccountId] = useState("");
  const [metaAdsAccounts, setMetaAdsAccounts] = useState<Array<{ id: string; name: string; currency: string }>>([]);
  const [isTestingMetaAds, setIsTestingMetaAds] = useState(false);
  const [isSavingMetaAds, setIsSavingMetaAds] = useState(false);
  const [metaAdsMessage, setMetaAdsMessage] = useState<Msg>(null);
  const [metaAdsTokenExpiresAt, setMetaAdsTokenExpiresAt] = useState<string | null>(null);
  // Duplicate check days
  const [duplicateCheckDays, setDuplicateCheckDays] = useState(14);
  const [isSavingDuplicateDays, setIsSavingDuplicateDays] = useState(false);
  const [duplicateDaysMessage, setDuplicateDaysMessage] = useState<Msg>(null);
  // Shipping costs
  const [courierCost, setCourierCost] = useState("");
  const [packagingCost, setPackagingCost] = useState("");
  const [isSavingShipping, setIsSavingShipping] = useState(false);
  const [shippingMessage, setShippingMessage] = useState<Msg>(null);

  const [showHelpshipPostcode, setShowHelpshipPostcode] = useState(false);
  const [isSavingHelpshipPostcode, setIsSavingHelpshipPostcode] = useState(false);
  const [helpshipPostcodeMessage, setHelpshipPostcodeMessage] = useState<Msg>(null);

  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [isSavingWhatsapp, setIsSavingWhatsapp] = useState(false);
  const [whatsappMessage, setWhatsappMessage] = useState<Msg>(null);

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/settings");
        if (!response.ok) throw new Error("Failed to load settings");
        const data = await response.json();
        setHelpshipClientId(data.settings.helpship_client_id || "");
        setVatEnabled(data.settings.vat_enabled === true);
        setVatLoaded(true);
        setHasExistingSecret(!!data.settings.helpship_client_secret);
        setHelpshipClientSecret("");
        setHasExistingMetaAdsToken(!!data.settings.meta_ads_access_token);
        setMetaAdsToken("");
        setMetaAdsAccountId(data.settings.meta_ads_account_id || "");
        setMetaAdsTokenExpiresAt(data.settings.meta_ads_token_expires_at || null);
        setCourierCost(data.settings.courier_cost != null ? String(data.settings.courier_cost) : "");
        setPackagingCost(data.settings.packaging_cost != null ? String(data.settings.packaging_cost) : "");
        setShowHelpshipPostcode(data.settings.show_helpship_postcode === true);
        setWhatsappEnabled(data.settings.whatsapp_confirmation_enabled === true);
      } catch (error) {
        console.error("Error loading settings:", error);
        setCredentialsMessage({ type: "error", text: "Failed to load settings" });
      }
    }
    async function loadDuplicateDays() {
      try {
        const response = await fetch("/api/settings/duplicate-days");
        if (response.ok) {
          const data = await response.json();
          setDuplicateCheckDays(data.duplicate_check_days || 14);
        }
      } catch (error) {
        console.error("Error loading duplicate days:", error);
      }
    }
    loadSettings();
    loadDuplicateDays();
  }, []);

  async function handleValidateCredentials() {
    setIsValidatingCredentials(true);
    setCredentialsMessage(null);
    setValidationStatus(null);
    try {
      if (!helpshipClientId || !helpshipClientSecret) {
        throw new Error("Both Client ID and Client Secret are required");
      }
      const response = await fetch("/api/settings/validate-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ helpshipClientId, helpshipClientSecret }),
      });
      const data = await response.json();
      if (data.valid) {
        setValidationStatus("valid");
        setCredentialsMessage({ type: "success", text: "Credențiale valide! ✓ Le poți salva acum." });
      } else {
        setValidationStatus("invalid");
        setCredentialsMessage({ type: "error", text: `Credențiale invalide: ${data.error}` });
      }
    } catch (error) {
      setValidationStatus("invalid");
      setCredentialsMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to validate credentials" });
    } finally {
      setIsValidatingCredentials(false);
    }
  }

  async function handleSaveCredentials(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingCredentials(true);
    setCredentialsMessage(null);
    try {
      if (!helpshipClientId || !helpshipClientSecret) {
        throw new Error("Both Client ID and Client Secret are required");
      }
      setIsValidatingCredentials(true);
      const validateResponse = await fetch("/api/settings/validate-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ helpshipClientId, helpshipClientSecret }),
      });
      const validateData = await validateResponse.json();
      setIsValidatingCredentials(false);
      if (!validateData.valid) {
        setValidationStatus("invalid");
        throw new Error(`Credențiale invalide: ${validateData.error}`);
      }
      setValidationStatus("valid");
      const response = await fetch("/api/settings/credentials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ helpshipClientId, helpshipClientSecret }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to save credentials");
      }
      setCredentialsMessage({ type: "success", text: "Credențiale Helpship validate și salvate cu succes! ✓" });
      setHasExistingSecret(true);
      setHelpshipClientSecret("");
    } catch (error) {
      setCredentialsMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to save credentials" });
    } finally {
      setIsSavingCredentials(false);
      setIsValidatingCredentials(false);
    }
  }

  function openVatDialog() {
    setVatTarget(!vatEnabled);
    setVatConfirmText("");
    setVatDialogError(null);
    setVatDialogOpen(true);
  }

  async function confirmVatChange() {
    setIsSavingVat(true);
    setVatDialogError(null);
    try {
      const response = await fetch("/api/settings/vat", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vatEnabled: vatTarget, confirmText: vatConfirmText }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setVatDialogError(data.error || "Eroare la salvarea setărilor TVA.");
        return;
      }
      setVatEnabled(vatTarget);
      setVatDialogOpen(false);
      setVatMessage({ type: "success", text: "Setările TVA au fost salvate." });
    } catch {
      setVatDialogError("Eroare la salvarea setărilor TVA.");
    } finally {
      setIsSavingVat(false);
    }
  }

  async function saveDuplicateDays(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingDuplicateDays(true);
    setDuplicateDaysMessage(null);
    try {
      const response = await fetch("/api/settings/duplicate-days", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duplicate_check_days: duplicateCheckDays }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to save");
      }
      setDuplicateDaysMessage({ type: "success", text: "Setarea a fost salvată." });
    } catch (error) {
      setDuplicateDaysMessage({ type: "error", text: error instanceof Error ? error.message : "Eroare la salvare." });
    } finally {
      setIsSavingDuplicateDays(false);
    }
  }

  async function saveHelpshipPostcode(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingHelpshipPostcode(true);
    setHelpshipPostcodeMessage(null);
    try {
      const response = await fetch("/api/settings/helpship-postcode", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: showHelpshipPostcode }),
      });
      if (!response.ok) throw new Error("Failed to save");
      setHelpshipPostcodeMessage({ type: "success", text: "Setarea a fost salvată." });
    } catch {
      setHelpshipPostcodeMessage({ type: "error", text: "Eroare la salvare." });
    } finally {
      setIsSavingHelpshipPostcode(false);
    }
  }

  async function saveWhatsapp(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingWhatsapp(true);
    setWhatsappMessage(null);
    try {
      const response = await fetch("/api/settings/whatsapp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: whatsappEnabled }),
      });
      if (!response.ok) throw new Error("Failed to save WhatsApp settings");
      setWhatsappMessage({ type: "success", text: "Setarea WhatsApp a fost salvată." });
    } catch {
      setWhatsappMessage({ type: "error", text: "Eroare la salvarea setării WhatsApp." });
    } finally {
      setIsSavingWhatsapp(false);
    }
  }

  async function testMetaAds() {
    setIsTestingMetaAds(true);
    setMetaAdsMessage(null);
    setMetaAdsAccounts([]);
    try {
      const tokenParam = metaAdsToken ? `?token=${encodeURIComponent(metaAdsToken)}` : "";
      const res = await fetch(`/api/ads/accounts${tokenParam}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to connect");
      if (!data.accounts || data.accounts.length === 0) throw new Error("No ad accounts found for this token");
      setMetaAdsAccounts(data.accounts);
      if (!metaAdsAccountId && data.accounts.length > 0) setMetaAdsAccountId(data.accounts[0].id);
      setMetaAdsMessage({ type: "success", text: `${data.accounts.length} cont(uri) de anunțuri găsite!` });
    } catch (error) {
      setMetaAdsMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to test connection" });
    } finally {
      setIsTestingMetaAds(false);
    }
  }

  async function saveMetaAds() {
    setIsSavingMetaAds(true);
    setMetaAdsMessage(null);
    try {
      const body: Record<string, string> = {};
      if (metaAdsToken) body.metaAdsAccessToken = metaAdsToken;
      if (metaAdsAccountId) body.metaAdsAccountId = metaAdsAccountId;
      if (Object.keys(body).length === 0) throw new Error("Introdu un token sau selectează un cont");
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save");
      }
      setMetaAdsMessage({ type: "success", text: "Setările Meta Ads au fost salvate!" });
      if (metaAdsToken) {
        setHasExistingMetaAdsToken(true);
        setMetaAdsToken("");
        const settingsRes = await fetch("/api/settings");
        if (settingsRes.ok) {
          const settingsData = await settingsRes.json();
          setMetaAdsTokenExpiresAt(settingsData.settings.meta_ads_token_expires_at || null);
        }
      }
    } catch (error) {
      setMetaAdsMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to save" });
    } finally {
      setIsSavingMetaAds(false);
    }
  }

  async function saveShipping() {
    setIsSavingShipping(true);
    setShippingMessage(null);
    try {
      const res = await fetch("/api/settings/shipping-costs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courierCost, packagingCost }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Eroare la salvare");
      }
      setShippingMessage({ type: "success", text: "Costuri de livrare salvate!" });
    } catch (error) {
      setShippingMessage({ type: "error", text: error instanceof Error ? error.message : "Eroare la salvare" });
    } finally {
      setIsSavingShipping(false);
    }
  }

  const tokenBadge = (() => {
    if (!metaAdsTokenExpiresAt) return null;
    const diffMs = new Date(metaAdsTokenExpiresAt).getTime() - Date.now();
    const daysLeft = Math.floor(diffMs / 86400000);
    const isExpired = diffMs <= 0;
    const isWarning = daysLeft <= 7;
    return (
      <UiBadge tone={isExpired ? "red" : isWarning ? "orange" : "gray"} className="mt-2 !h-auto py-1">
        <Clock className="h-3 w-3" aria-hidden="true" />
        {isExpired ? "Token expirat" : `Token expiră în ${daysLeft} zile (${new Date(metaAdsTokenExpiresAt).toLocaleDateString("ro-RO")})`}
      </UiBadge>
    );
  })();

  const navItems = [
    { href: "#integrari", label: "Integrări" },
    { href: "#comenzi", label: "Comenzi" },
    { href: "#financiar", label: "Financiar" },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-[22px] font-bold text-ui-t1">Setări</h1>
        <p className="mt-0.5 text-sm text-ui-t3">Configurează integrările și preferințele aplicației</p>
      </div>

      <nav aria-label="Secțiuni setări" className="flex gap-2">
        {navItems.map((n) => (
          <a key={n.href} href={n.href} className="inline-flex h-9 items-center rounded-full bg-ui-raised px-4 text-[13px] font-semibold text-ui-t2 hover:text-ui-t1">{n.label}</a>
        ))}
      </nav>

      <div id="integrari" className="scroll-mt-24 space-y-5">
        <form onSubmit={handleSaveCredentials}>
          <Section title="Helpship WMS">
            <UiField label="Client ID">
              <UiInput
                type="text"
                autoComplete="off"
                value={helpshipClientId}
                onChange={(e) => { setHelpshipClientId(e.target.value); setValidationStatus(null); }}
                className="max-w-md"
                placeholder="Enter client ID"
                required
              />
            </UiField>

            <UiField
              label={<>Client Secret{hasExistingSecret && <span className="ml-2 text-xs font-normal text-ui-green-fg">(Configurat ✓)</span>}</>}
              hint="OAuth2 client secret pentru autentificarea în API-ul Helpship"
            >
              <UiInput
                type="password"
                autoComplete="new-password"
                value={helpshipClientSecret}
                onChange={(e) => { setHelpshipClientSecret(e.target.value); setValidationStatus(null); }}
                className="max-w-md"
                placeholder={hasExistingSecret ? "Introdu secretul nou pentru a actualiza" : "Enter client secret"}
                required
              />
            </UiField>

            {validationStatus && (
              <UiBanner tone={validationStatus === "valid" ? "success" : "error"}>
                {validationStatus === "valid" ? "Credențiale verificate cu succes" : "Credențiale invalide"}
              </UiBanner>
            )}

            <Message msg={credentialsMessage} />

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <UiButton onClick={handleValidateCredentials} disabled={isValidatingCredentials || !helpshipClientId || !helpshipClientSecret}>
                {isValidatingCredentials ? "Se testează..." : "Testează conexiunea"}
              </UiButton>
              <UiButton type="submit" variant="primary" disabled={isSavingCredentials || isValidatingCredentials}>
                {isSavingCredentials ? (isValidatingCredentials ? "Se validează..." : "Se salvează...") : "Salvează credențialele"}
              </UiButton>
            </div>
          </Section>
        </form>

        {isSuperadmin && (
          <Section title="Meta Ads Dashboard" description="Conectează contul Meta Ads pentru a vizualiza performanța campaniilor">
            <UiField label={<>Token{hasExistingMetaAdsToken && <span className="ml-2 text-xs font-normal text-ui-green-fg">(Configurat ✓)</span>}</>}>
              <UiInput
                type="password"
                autoComplete="new-password"
                value={metaAdsToken}
                onChange={(e) => { setMetaAdsToken(e.target.value); setMetaAdsAccounts([]); setMetaAdsMessage(null); }}
                className="max-w-md"
                placeholder={hasExistingMetaAdsToken ? "Introdu token nou pentru a actualiza" : "Enter Meta access token"}
              />
            </UiField>
            {tokenBadge}

            <div>
              <UiButton onClick={testMetaAds} disabled={isTestingMetaAds || (!metaAdsToken && !hasExistingMetaAdsToken)}>
                {isTestingMetaAds ? "Se testează..." : "Testează conexiunea"}
              </UiButton>
            </div>

            {metaAdsAccounts.length > 0 && (
              <UiField label="Ad Account">
                <UiSelect value={metaAdsAccountId} onChange={(e) => setMetaAdsAccountId(e.target.value)} className="max-w-md">
                  {metaAdsAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.id}) - {acc.currency}
                    </option>
                  ))}
                </UiSelect>
              </UiField>
            )}

            {metaAdsAccountId && metaAdsAccounts.length === 0 && (
              <div>
                <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Cont selectat</div>
                <p className="text-sm text-ui-t2">{metaAdsAccountId}</p>
              </div>
            )}

            <Message msg={metaAdsMessage} />

            <div className="flex justify-end">
              <UiButton variant="primary" onClick={saveMetaAds} disabled={isSavingMetaAds}>
                {isSavingMetaAds ? "Se salvează..." : "Salvează"}
              </UiButton>
            </div>
          </Section>
        )}
      </div>

      <div id="comenzi" className="scroll-mt-24 space-y-5">
        <form onSubmit={saveDuplicateDays}>
          <Section title="Detectare comenzi duplicate">
            <UiField
              label="Număr de zile pentru verificare duplicate"
              hint="La confirmarea unei comenzi, sistemul verifică dacă același client a mai plasat o comandă în ultimele X zile."
              htmlFor="duplicate-days"
            >
              <div className="flex items-center gap-3">
                <UiInput
                  id="duplicate-days"
                  type="number"
                  min={1}
                  max={365}
                  value={duplicateCheckDays}
                  onChange={(e) => setDuplicateCheckDays(parseInt(e.target.value) || 14)}
                  className="!w-24"
                  required
                />
                <span className="text-sm text-ui-t3">zile</span>
              </div>
            </UiField>

            <Message msg={duplicateDaysMessage} />

            <div className="flex justify-end">
              <UiButton type="submit" variant="primary" disabled={isSavingDuplicateDays}>
                {isSavingDuplicateDays ? "Se salvează..." : "Salvează"}
              </UiButton>
            </div>
          </Section>
        </form>

        <form onSubmit={saveHelpshipPostcode}>
          <Section title="Cod poștal sugerat de Helpship">
            <div>
              <UiSwitch checked={showHelpshipPostcode} onChange={setShowHelpshipPostcode}>
                <span className="font-medium">Arată în fereastra de confirmare codul poștal sugerat de Helpship</span>
              </UiSwitch>
              <p className="mt-1 text-xs text-ui-t3">
                Apare sub sugestiile aplicației, cu eticheta HELPSHIP; la click, codul se pune în câmpul Post Code. Helpship caută pe stradă,
                fără număr, deci în orașe poate diferi de codul aplicației. Nu schimbă nimic în comandă.
              </p>
            </div>

            <Message msg={helpshipPostcodeMessage} />

            <div className="flex justify-end">
              <UiButton type="submit" variant="primary" disabled={isSavingHelpshipPostcode}>
                {isSavingHelpshipPostcode ? "Se salvează..." : "Salvează"}
              </UiButton>
            </div>
          </Section>
        </form>

        {isSuperadmin && (
          <form onSubmit={saveWhatsapp}>
            <Section title="Confirmare comandă pe WhatsApp">
              <div>
                <UiSwitch checked={whatsappEnabled} onChange={setWhatsappEnabled}>
                  <span className="font-medium">Trimite mesaj de confirmare pe WhatsApp</span>
                </UiSwitch>
                <p className="mt-1 text-xs text-ui-t3">
                  Clientul primește mesajul imediat după ce comanda intră în Helpship. Se trimite doar pentru landing page-urile
                  la care ai activat iconița WhatsApp în pagina Landing Pages.
                </p>
              </div>

              <Message msg={whatsappMessage} />

              <div className="flex justify-end">
                <UiButton type="submit" variant="primary" disabled={isSavingWhatsapp}>
                  {isSavingWhatsapp ? "Se salvează..." : "Salvează"}
                </UiButton>
              </div>
            </Section>
          </form>
        )}
      </div>

      <div id="financiar" className="scroll-mt-24 space-y-5">
        <Section title="Setări TVA">
          {!vatLoaded ? (
            <p className="text-sm text-ui-t3">Se încarcă...</p>
          ) : (
            <>
              <UiBanner tone={vatEnabled ? "success" : "info"}>
                <span className="font-semibold">{vatEnabled ? "Plătitor de TVA (21%)" : "Neplătitor de TVA"}</span>
                <span className="mt-0.5 block text-xs">
                  {vatEnabled
                    ? "Comenzile trimise către Helpship includ TVA de 21% pe produse și livrare."
                    : "Comenzile trimise către Helpship NU includ TVA (0%)."}
                </span>
              </UiBanner>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="min-w-0 flex-1 text-xs text-ui-t3">
                  Modificarea afectează doar comenzile noi, cele deja trimise rămân neschimbate. Fiecare modificare este înregistrată în Activity Log.
                </span>
                {isOwner ? (
                  <UiButton onClick={openVatDialog} className="shrink-0">Modifică</UiButton>
                ) : (
                  <span className="shrink-0 text-xs text-ui-t3">Doar proprietarul poate modifica</span>
                )}
              </div>
            </>
          )}

          <Message msg={vatMessage} />
        </Section>

        <Section
          title="Costuri livrare"
          description={<>Folosite pentru a pre-completa câmpul „Cost livrare” din Calculatorul ROAS. Dacă ești plătitor TVA, introdu sumele <strong className="text-ui-t2">fără TVA</strong>.</>}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <UiField label="Cost curier / comandă" htmlFor="courier-cost">
              <div className="flex items-center gap-2">
                <UiInput id="courier-cost" type="number" min="0" step="0.01" value={courierCost} onChange={(e) => setCourierCost(e.target.value)} placeholder="ex. 15.00" />
                <span className="shrink-0 text-sm text-ui-t3">RON</span>
              </div>
            </UiField>
            <UiField label="Cost împachetare / comandă" htmlFor="packaging-cost">
              <div className="flex items-center gap-2">
                <UiInput id="packaging-cost" type="number" min="0" step="0.01" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} placeholder="ex. 3.00" />
                <span className="shrink-0 text-sm text-ui-t3">RON</span>
              </div>
            </UiField>
          </div>

          {(courierCost || packagingCost) && (
            <p className="text-xs text-ui-t3">
              Total cost livrare:{" "}
              <span className="font-semibold text-ui-t1">
                {((parseFloat(courierCost) || 0) + (parseFloat(packagingCost) || 0)).toFixed(2)} RON
              </span>
            </p>
          )}

          <Message msg={shippingMessage} />

          <div className="flex justify-end">
            <UiButton variant="primary" onClick={saveShipping} disabled={isSavingShipping}>
              {isSavingShipping ? "Se salvează..." : "Salvează"}
            </UiButton>
          </div>
        </Section>
      </div>

      <UiBanner tone="info">
        <span className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Notă de securitate:</strong> Client Secret-ul este criptat și stocat în siguranță. Din motive de securitate, secretul nu este afișat după salvare — trebuie reintrodus doar dacă dorești să îl actualizezi.
          </span>
        </span>
      </UiBanner>

      {vatDialogOpen && renderVatDialog()}
    </div>
  );

  function renderVatDialog() {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
        onMouseDown={(e) => { if (e.target === e.currentTarget && !isSavingVat) setVatDialogOpen(false); }}
      >
        <div role="dialog" aria-modal="true" aria-label={vatTarget ? "Treci pe plătitor de TVA?" : "Treci pe neplătitor de TVA?"} className="w-full overflow-hidden rounded-t-[20px] border border-ui-line bg-ui-surface text-ui-t1 shadow-ui sm:max-w-[460px] sm:rounded-2xl">
          <div className="flex gap-3.5 px-[22px] pb-1.5 pt-5">
            <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-ui-amber-bg text-ui-amber-fg" aria-hidden="true"><TriangleAlert className="h-5 w-5" /></span>
            <div className="min-w-0 space-y-3">
              <h3 className="text-base font-bold">{vatTarget ? "Treci pe plătitor de TVA?" : "Treci pe neplătitor de TVA?"}</h3>
              <p className="text-sm text-ui-t2">
                {vatTarget
                  ? "Comenzile noi vor pleca către Helpship cu TVA de 21% pe produse și livrare."
                  : "Comenzile noi vor pleca către Helpship fără TVA (0%)."}
              </p>
              <p className="text-xs text-ui-t3">Comenzile deja trimise nu se schimbă.</p>
              <UiField label={<>Pentru confirmare, scrie <span className="font-mono text-ui-t1">{vatConfirmationPhrase(vatTarget)}</span></>}>
                <UiInput type="text" value={vatConfirmText} onChange={(e) => setVatConfirmText(e.target.value)} autoFocus autoComplete="off" />
              </UiField>
              {vatDialogError && <p role="alert" className="text-xs text-ui-red-fg">{vatDialogError}</p>}
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 px-[22px] pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-4 sm:flex-row sm:justify-end sm:gap-2.5 sm:pb-5">
            <UiButton size="lg" className="sm:!h-[38px]" onClick={() => setVatDialogOpen(false)} disabled={isSavingVat}>Renunță</UiButton>
            <UiButton variant="primary" size="lg" className="sm:!h-[38px]" onClick={confirmVatChange} disabled={isSavingVat || !vatConfirmationMatches(vatTarget, vatConfirmText)}>
              {isSavingVat ? "Se salvează..." : "Confirmă modificarea"}
            </UiButton>
          </div>
        </div>
      </div>
    );
  }
}
