"use client";

import { useEffect, useState, Suspense, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Ban, ChevronRight, Search, Star, Users, X } from "lucide-react";
import type { Customer } from "@/lib/types";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiInput from "@/components/ui-new/Input";
import UiPagination from "@/components/ui-new/Pagination";

type CustomerRow = Customer & {
  isBlacklisted?: boolean;
  blacklistedAt?: string | null;
  blacklistedReason?: string | null;
  isLoyal?: boolean;
};

interface Counts {
  all: number;
  blacklisted: number;
  loyal: number;
}

const th = "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-ui-t3";
const td = "px-4 py-3.5 text-sm text-ui-t2 whitespace-nowrap";

function PageHeader() {
  return (
    <div>
      <h1 className="text-[22px] font-bold text-ui-t1">Clienți</h1>
      <p className="mt-0.5 text-sm text-ui-t3">Lista completă a clienților și istoricul comenzilor</p>
    </div>
  );
}

function CustomersPageContent() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [onlyBlacklisted, setOnlyBlacklisted] = useState(false);
  const [onlyLoyal, setOnlyLoyal] = useState(false);
  const searchParams = useSearchParams();
  const router = useRouter();
  const phoneFilter = searchParams.get("phone");
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const customersPerPage = 25;

  useEffect(() => {
    fetchCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  // Reload from the first page when the blacklist or loyal filter is toggled
  useEffect(() => {
    setCurrentPage(1);
    fetchCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlyBlacklisted, onlyLoyal]);

  // Debounced search effect
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      setCurrentPage(1); // Reset to first page when searching
      fetchCustomers();
    }, 300);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  async function fetchCustomers() {
    try {
      setIsLoading(true);
      const offset = (currentPage - 1) * customersPerPage;
      const params = new URLSearchParams({
        limit: customersPerPage.toString(),
        offset: offset.toString(),
      });

      // Use phoneFilter as search query if present, otherwise use manual search
      const effectiveQuery = phoneFilter || searchQuery.trim();
      if (effectiveQuery) {
        params.append("q", effectiveQuery);
      }
      if (onlyBlacklisted) {
        params.append("blacklisted", "true");
      }
      if (onlyLoyal) {
        params.append("loyal", "true");
      }

      const response = await fetch(`/api/customers/list?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch customers");
      }

      setCustomers(data.customers);
      setTotalCustomers(data.total);
      if (data.counts) setCounts(data.counts);

      // If phone filter is present, check for matching customer
      if (phoneFilter && data.customers.length > 0) {
        const matchingCustomer = data.customers.find(
          (c: Customer) => c.phone === phoneFilter
        );

        if (matchingCustomer) {
          // Redirect to customer details page
          router.push(`/admin/customers/${matchingCustomer.id}`);
        } else {
          // Show error if no matching customer found
          setError(`Nu s-a găsit niciun client cu numărul de telefon: ${phoneFilter}`);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("ro-RO", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  }

  function formatPrice(price: number) {
    return price.toFixed(2);
  }

  const totalPages = Math.ceil(totalCustomers / customersPerPage);
  const startIndex = (currentPage - 1) * customersPerPage + 1;
  const endIndex = Math.min(currentPage * customersPerPage, totalCustomers);

  const handleClearSearch = () => {
    setSearchQuery("");
    setCurrentPage(1);
  };

  const badges = (c: CustomerRow) => (
    <>
      {c.isBlacklisted && <UiBadge tone="red">BLACKLIST</UiBadge>}
      {c.isLoyal && <UiBadge tone="green"><Star className="h-3 w-3" aria-hidden="true" />FIDEL</UiBadge>}
    </>
  );

  const blacklistNote = (c: CustomerRow) =>
    c.isBlacklisted ? (
      <div className="mt-1 text-xs text-ui-red-fg">
        {c.blacklistedAt ? `Din ${formatDate(c.blacklistedAt)}` : ""}
        {c.blacklistedReason ? ` · Motiv: ${c.blacklistedReason}` : ""}
      </div>
    ) : null;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <PageHeader />

      {/* Summary cards (unfiltered counts, they do not change with the filters below); a row that scrolls sideways on phones */}
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto sm:grid sm:grid-cols-3 sm:overflow-visible [&>*]:shrink-0 [&>*]:basis-[78%] [&>*]:snap-start sm:[&>*]:basis-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[
          { label: "Total clienți", value: counts ? counts.all : totalCustomers, icon: <Users className="h-5 w-5" />, cls: "bg-ui-blue-bg text-ui-blue-fg" },
          { label: "Pe blacklist", value: counts ? counts.blacklisted : "-", icon: <Ban className="h-5 w-5" />, cls: "bg-ui-red-bg text-ui-red-fg" },
          { label: "Clienți fideli", value: counts ? counts.loyal : "-", icon: <Star className="h-5 w-5" />, cls: "bg-ui-green-bg text-ui-green-fg" },
        ].map((k) => (
          <UiCard key={k.label} className="flex items-center gap-3.5 px-[18px] py-4">
            <span className={`grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] ${k.cls}`} aria-hidden="true">{k.icon}</span>
            <div>
              <div className="text-[12.5px] text-ui-t3">{k.label}</div>
              <div className="text-[26px] font-bold leading-tight tracking-tight tabular-nums text-ui-t1">{typeof k.value === "number" ? k.value.toLocaleString("ro-RO") : k.value}</div>
            </div>
          </UiCard>
        ))}
      </div>

      {/* Search + filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ui-t3" aria-hidden="true" />
          <UiInput
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Caută după nume sau telefon..."
            aria-label="Caută client"
            className="pl-10 pr-10"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Șterge căutarea"
              className="absolute inset-y-0 right-0 grid w-10 place-items-center text-ui-t3 hover:text-ui-t1"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
        </div>
        <UiButton
          size="lg"
          variant={onlyBlacklisted ? "danger" : "secondary"}
          aria-pressed={onlyBlacklisted}
          onClick={() => setOnlyBlacklisted((v) => !v)}
        >
          <Ban className="h-4 w-4" aria-hidden="true" /> Doar blacklist
        </UiButton>
        <UiButton
          size="lg"
          variant={onlyLoyal ? "success" : "secondary"}
          aria-pressed={onlyLoyal}
          onClick={() => setOnlyLoyal((v) => !v)}
        >
          <Star className="h-4 w-4" aria-hidden="true" /> Doar fideli
        </UiButton>
      </div>

      {isLoading ? (
        <UiCard className="p-8 text-center">
          <p className="text-ui-t3">Se încarcă clienții...</p>
        </UiCard>
      ) : error ? (
        <UiBanner tone="error">{error}</UiBanner>
      ) : customers.length === 0 ? (
        <UiCard className="p-8 text-center">
          <p className="text-ui-t3">
            {onlyBlacklisted ? "Nu există clienți pe blacklist." : onlyLoyal ? "Nu există clienți fideli." : "Nu există clienți înregistrați încă."}
          </p>
        </UiCard>
      ) : (
        <>
          {/* Desktop table */}
          <UiCard className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-ui-raised">
                  <tr>
                    <th className={`${th} text-left`}>Nume</th>
                    <th className={`${th} text-left`}>Telefon</th>
                    <th className={`${th} text-right`}>Comenzi</th>
                    <th className={`${th} text-right`}>Valoare totală</th>
                    <th className={`${th} text-left`}>Prima comandă</th>
                    <th className={`${th} text-left`}>Ultima comandă</th>
                    <th className={`${th} text-right`}>Detalii</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ui-line">
                  {customers.map((customer) => (
                    <tr key={customer.id} className="cursor-pointer transition-colors hover:bg-ui-raised/60" onClick={() => router.push(`/admin/customers/${customer.id}`)}>
                      <td className={td}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-ui-t1">{customer.name || "-"}</span>
                          {badges(customer)}
                        </div>
                        {blacklistNote(customer)}
                      </td>
                      <td className={`${td} tabular-nums`}>{customer.phone}</td>
                      <td className={`${td} text-right tabular-nums`}>{customer.totalOrders}</td>
                      <td className={`${td} text-right font-semibold tabular-nums text-ui-green-fg`}>{formatPrice(customer.totalSpent)} RON</td>
                      <td className={td}>{customer.firstOrderDate ? formatDate(customer.firstOrderDate) : "-"}</td>
                      <td className={td}>{customer.lastOrderDate ? formatDate(customer.lastOrderDate) : "-"}</td>
                      <td className={`${td} text-right`}>
                        <Link
                          href={`/admin/customers/${customer.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-ui-raised px-3 text-[12.5px] font-semibold text-ui-t1 hover:bg-ui-line"
                        >
                          Vezi detalii <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </UiCard>

          {/* Phone cards: the whole card opens the customer */}
          <div className="space-y-3 md:hidden">
            {customers.map((customer) => (
              <UiCard key={customer.id} className="relative flex cursor-pointer items-center gap-2 px-3.5 py-3" onClick={() => router.push(`/admin/customers/${customer.id}`)}>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ui-t1">{customer.name || "-"}</span>
                    {badges(customer)}
                  </div>
                  <div className="text-[13px] tabular-nums text-ui-t2">{customer.phone}</div>
                  <div className="flex items-center justify-between text-[13px] tabular-nums">
                    <span className="text-ui-t2">{customer.totalOrders} {customer.totalOrders === 1 ? "comandă" : "comenzi"}</span>
                    <b className="text-ui-green-fg">{formatPrice(customer.totalSpent)} RON</b>
                  </div>
                  <div className="text-xs tabular-nums text-ui-t3">
                    Prima {customer.firstOrderDate ? formatDate(customer.firstOrderDate) : "-"} · Ultima {customer.lastOrderDate ? formatDate(customer.lastOrderDate) : "-"}
                  </div>
                  {blacklistNote(customer)}
                </div>
                <Link href={`/admin/customers/${customer.id}`} onClick={(e) => e.stopPropagation()} aria-label={`Vezi detalii ${customer.name || ""}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ui-t3">
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </Link>
              </UiCard>
            ))}
          </div>

          <UiPagination current={currentPage} total={totalPages} onPage={(n) => setCurrentPage(Math.min(Math.max(1, n), totalPages))}>
            Afișare {startIndex.toLocaleString("ro-RO")}–{endIndex.toLocaleString("ro-RO")} din {totalCustomers.toLocaleString("ro-RO")} clienți
          </UiPagination>
        </>
      )}
    </div>
  );
}

export default function CustomersNew() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl space-y-5">
          <PageHeader />
          <UiCard className="p-8 text-center">
            <p className="text-ui-t3">Se încarcă clienții...</p>
          </UiCard>
        </div>
      }
    >
      <CustomersPageContent />
    </Suspense>
  );
}
