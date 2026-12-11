import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadAdsReport } from "@/lib/pages-ads";

/**
 * GET /api/superadmin/break-even/ads
 * The same verdicts as the daily email, per campaign (CBO) or per ad set (ABO), on the last 7 closed days.
 * Read-only. Superadmin only.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const user = session.user as any;
    if (user.activeRole !== "owner" || !user.isSuperadminOrg) {
      return NextResponse.json({ error: "Access denied. Superadmin privileges required." }, { status: 403 });
    }
    const organizationId: string | undefined = user.activeOrganizationId;
    if (!organizationId) return NextResponse.json({ error: "No organization" }, { status: 400 });

    const { ads, from, to, from3 } = await loadAdsReport(organizationId);
    if (!ads.connected) return NextResponse.json({ connected: false, error: ads.error, units: [], periods: { from, to, from3 } });

    // CBO campaigns as a whole, ABO campaigns through their ad sets (the budget is set there)
    const units = [...ads.campaigns.filter((c) => !c.isAbo), ...ads.adsets].map((u) => ({
      key: u.key,
      kind: u.kind,
      name: u.name,
      parent: u.parent,
      product: u.product,
      active: u.active,
      dailyBudget: u.dailyBudget,
      spend: u.spend,
      orders: u.ordered,
      cpa: u.cpa,
      recent3: u.recent3,
      cpaMax: u.cpaMax,
      scaleBelow: u.scaleBelow,
      stopAbove: u.stopAbove,
      verdict: u.verdict,
      nearScale: u.nearScale,
      trend: u.trend,
      trendPct: u.trendPct,
      budgetChange: u.budgetChange,
    }));
    units.sort((a, b) => b.spend - a.spend);
    return NextResponse.json({ connected: true, error: "error" in ads ? ads.error ?? null : null, units, periods: { from, to, from3 } });
  } catch (error) {
    console.error("Error in GET /api/superadmin/break-even/ads:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}
