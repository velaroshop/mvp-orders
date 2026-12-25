import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getUiVersion } from "@/lib/ui-version";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import BillingBanner from "./components/BillingBanner";
import NewShell from "./components/new-shell/NewShell";
import { UiVersionProvider } from "@/lib/ui-version-context";
import { ThemeScope } from "@/lib/ui-theme-context";
import { getUserTheme } from "@/lib/ui-theme";
import { EMS_APP_METADATA, EMS_METADATA, EMS_VIEWPORT } from "@/lib/brand";
import "./ui-new.css";

export const metadata = { ...EMS_METADATA, ...EMS_APP_METADATA };
export const viewport = EMS_VIEWPORT;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The redesign is rolled out per organization. 'classic' keeps the sidebar layout exactly as before; the tokens of the
  // new interface only exist inside data-ui="new". The classic interface is dark only; the new one has a dark and a light theme.
  const session = await getServerSession(authOptions);
  const uiVersion = await getUiVersion(session?.user?.activeOrganizationId);

  if (uiVersion === "new") {
    // The light theme is offered only to the owner of the superadmin organization for now; everyone else stays on dark
    const user = session?.user as { id?: string; activeRole?: string; isSuperadminOrg?: boolean } | undefined;
    const canChooseTheme = user?.activeRole === "owner" && user?.isSuperadminOrg === true;
    const theme = canChooseTheme ? await getUserTheme(user?.id) : "dark";
    return (
      <ThemeScope initial={theme} canChoose={canChooseTheme}>
        <UiVersionProvider value="new">
          <NewShell banner={<BillingBanner />}>{children}</NewShell>
        </UiVersionProvider>
      </ThemeScope>
    );
  }

  return (
    <UiVersionProvider value="classic">
      <div className="flex min-h-screen bg-zinc-950" data-ui="classic">
        {/* Sidebar */}
        <Sidebar />

        {/* Topbar */}
        <Topbar />

        {/* Main content */}
        <main className="flex-1 min-w-0 mt-20 lg:ml-56 overflow-x-hidden">
          <div className="p-4 lg:p-8">
            <BillingBanner />
            {children}
          </div>
        </main>
      </div>
    </UiVersionProvider>
  );
}
