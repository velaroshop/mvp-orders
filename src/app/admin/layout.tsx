import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import BillingBanner from "./components/BillingBanner";
import { EMS_METADATA } from "@/lib/brand";

export const metadata = EMS_METADATA;

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-zinc-950">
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
  );
}
