import { supabaseAdmin } from "@/lib/supabase";
import { bucharestDateKey, bucharestDayEndIso, bucharestDayStartIso, shiftDateKey } from "@/lib/romania-time";
import { fetchAdInsights, fetchAdStatuses, fetchAdsetInfo, fetchBudgetChanges, fetchCampaignInfo, type MetaAdInsightRow, type MetaAdsetInfo, type MetaCampaignInfo, type MetaBudgetChange } from "@/lib/meta-ads";
import { loadBreakEven } from "@/lib/break-even-data";
import { COOLDOWN_DAYS, SCALE_3D_MIN_ORDERS_ADSET, buildAdIndex, cpaTrend, diagnose, judgeAd, minOrders3ForScale, normalizeKey, resolveAd, type AdThresholds, type Funnel } from "@/lib/ads-verdict";

const PAGE_SIZE = 1000;
const MAX_ROWS = 50000;

/** The columns of a visit that the per-ad analysis needs */
export type AdsVisit = {
  created_at: string;
  slug: string;
  utm_campaign: string | null;
  utm_content: string | null;
  form_seen: boolean;
  form_started: boolean;
  ordered: boolean;
};

type AdAgg = Funnel & { slugs: Map<string, number> };
const emptyAgg = (): AdAgg => ({ visits: 0, formSeen: 0, started: 0, ordered: 0, slugs: new Map() });
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;

/** Visits of a period reduced to the columns needed to count orders per ad (used for the previous period). */
async function fetchAdVisits(organizationId: string, from: string, to: string) {
  const rows: { slug: string; utm_campaign: string | null; utm_content: string | null; ordered: boolean }[] = [];
  for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
    const { data, error } = await supabaseAdmin
      .from("page_visits")
      .select("slug, utm_campaign, utm_content, ordered")
      .eq("organization_id", organizationId)
      .gte("created_at", bucharestDayStartIso(from))
      .lte("created_at", bucharestDayEndIso(to))
      .order("created_at", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as typeof rows));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

/**
 * Per ad: spend from Meta + visits and orders from the own pages, the CPA against the break-even thresholds of the
 * product, a verdict (scale / watch / stop / too early), the trend against the previous period and a plain-words diagnosis.
 * Never throws: when Meta is not connected or fails, the rest of the statistics still load.
 */
export async function buildAds(organizationId: string, from: string, to: string, visits: AdsVisit[]) {
  try {
    const { data: settings } = await supabaseAdmin
      .from("settings")
      .select("meta_ads_access_token, meta_ads_account_id")
      .eq("organization_id", organizationId)
      .maybeSingle();
    const token = settings?.meta_ads_access_token as string | undefined;
    if (!token) return { connected: false as const, error: "Meta Ads nu e conectat pentru această organizație (Setări → Meta Ads)." };

    const length = daysBetween(from, to);
    const prevTo = shiftDateKey(from, -1);
    const prevFrom = shiftDateKey(from, -length);

    // The ads live in several ad accounts: the ones the Meta dashboard already pulled data for (plus the default account)
    const { data: known } = await supabaseAdmin
      .from("ad_campaign_insights")
      .select("ad_account_id")
      .eq("organization_id", organizationId)
      .gte("date", shiftDateKey(from, -60))
      .order("date", { ascending: false })
      .limit(2000);
    const accounts = [...new Set([...(known ?? []).map((r: any) => r.ad_account_id as string), ...(settings?.meta_ads_account_id ? [settings.meta_ads_account_id as string] : [])])];
    if (accounts.length === 0) return { connected: false as const, error: "Nu există niciun cont de reclame cu date în sistem. Deschide întâi pagina Ads dashboard." };

    const perAccount = async <T,>(fetcher: (account: string) => Promise<T[]>) => (await Promise.all(accounts.map((a) => fetcher(a).catch((e) => { console.error("[Pages Ads]", a, String(e)); return [] as T[]; })))).flat();
    const statusesOf = async () => Object.assign({}, ...(await Promise.all(accounts.map((a) => fetchAdStatuses(token, a).catch(() => ({}))))));

    // Last 3 days of the period: only when the period is longer than that (otherwise the period is the check)
    const from3 = shiftDateKey(to, -2);
    const hasRecent3 = from3 > from;

    const campaignInfoOf = async () => Object.assign({}, ...(await Promise.all(accounts.map((a) => fetchCampaignInfo(token, a).catch(() => ({}))))));

    const adsetInfoOf = async () => Object.assign({}, ...(await Promise.all(accounts.map((a) => fetchAdsetInfo(token, a).catch(() => ({}))))));

    const [current, recent3Rows, previous, statuses, campaignInfo, adsetInfo, budgetChanges, prevVisits, breakEven, pages, landings, products] = await Promise.all([
      perAccount((a) => fetchAdInsights({ accessToken: token, adAccountId: a, since: from, until: to })),
      hasRecent3 ? perAccount((a) => fetchAdInsights({ accessToken: token, adAccountId: a, since: from3, until: to })) : Promise.resolve([] as MetaAdInsightRow[]),
      perAccount((a) => fetchAdInsights({ accessToken: token, adAccountId: a, since: prevFrom, until: prevTo })),
      statusesOf() as Promise<Record<string, string>>,
      campaignInfoOf() as Promise<Record<string, MetaCampaignInfo>>,
      adsetInfoOf() as Promise<Record<string, MetaAdsetInfo>>,
      perAccount((a) => fetchBudgetChanges(token, a, Math.floor(Date.now() / 1000) - 10 * 86400)),
      fetchAdVisits(organizationId, prevFrom, prevTo),
      loadBreakEven(organizationId),
      supabaseAdmin.from("landing_page_content").select("slug, blocks").eq("organization_id", organizationId),
      supabaseAdmin.from("landing_pages").select("slug, product_id").eq("organization_id", organizationId),
      supabaseAdmin.from("products").select("id, name").eq("organization_id", organizationId),
    ]);

    // Latest budget change per campaign: for COOLDOWN_DAYS days after it the campaign is not suggested for another change
    const todayKey = bucharestDateKey(new Date());
    const lastChange = new Map<string, MetaBudgetChange>();
    for (const c of budgetChanges) if (!lastChange.has(c.campaignId)) lastChange.set(c.campaignId, c);
    const budgetChangeOf = (cid: string) => {
      const c = lastChange.get(cid);
      if (!c) return null;
      const date = bucharestDateKey(new Date(c.time));
      const until = shiftDateKey(date, COOLDOWN_DAYS);
      const pct = c.oldBudget && c.newBudget ? Math.round(((c.newBudget - c.oldBudget) / c.oldBudget) * 100) : null;
      return { date, until, oldBudget: c.oldBudget, newBudget: c.newBudget, pct, active: todayKey < until };
    };

    // Page -> product -> break-even thresholds
    const productById = new Map((products.data ?? []).map((p: any) => [p.id, p.name as string]));
    const productOfLanding = new Map((landings.data ?? []).map((l: any) => [l.slug as string, productById.get(l.product_id) ?? null]));
    const productOfPage = new Map<string, string>();
    for (const page of pages.data ?? []) {
      const form = ((page as any).blocks ?? []).find((b: any) => b?.type === "form");
      const product = form?.landingSlug ? productOfLanding.get(form.landingSlug) : null;
      if (product && !productOfPage.has((page as any).slug)) productOfPage.set((page as any).slug, product);
    }
    const thresholdsOf = new Map<string, AdThresholds>();
    for (const row of breakEven.rows) {
      if (row.cpaMax != null && row.stopAbove != null && row.scaleBelow != null && row.cpaMax > 0) {
        thresholdsOf.set(row.product, { cpaMax: row.cpaMax, stopAbove: row.stopAbove, scaleBelow: row.scaleBelow });
      }
    }

    const index = buildAdIndex([...current, ...previous].map((a) => ({ adId: a.adId, adName: a.adName, campaignId: a.campaignId, campaignName: a.campaignName })));
    const metaById = new Map<string, MetaAdInsightRow>(current.map((a) => [a.adId, a]));
    const prevMetaById = new Map<string, MetaAdInsightRow>(previous.map((a) => [a.adId, a]));
    const recentMetaById = new Map<string, MetaAdInsightRow>(recent3Rows.map((a) => [a.adId, a]));
    const recentOrders = new Map<string, number>(); // orders of the last 3 days, per ad group and per campaign
    const bump = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);

    // Visits per ad (an ad = Meta ad id when the link matches one, otherwise the text of the link)
    const aggs = new Map<string, { agg: AdAgg; adIds: string[]; name: string; campaign: string; campaignId: string | null }>();
    const campaignAggs = new Map<string, AdAgg>();
    const pageFunnel = new Map<string, Funnel>();
    // Campaigns: the budget (CBO) is set there, so the scale / stop decision is taken per campaign
    const campaignNames = new Map<string, string>();
    const campaignByName = new Map<string, Set<string>>();
    for (const a of [...current, ...previous]) {
      campaignNames.set(a.campaignId, a.campaignName);
      const key = normalizeKey(a.campaignName);
      campaignByName.set(key, (campaignByName.get(key) ?? new Set()).add(a.campaignId));
    }
    const campaignIdOf = (campaign: string | null, content: string | null): string | null => {
      const ad = resolveAd(index, campaign, content);
      if (ad) return ad.refs[0].campaignId;
      const raw = (campaign ?? "").trim();
      if (!raw) return null;
      if (campaignNames.has(raw)) return raw;
      const ids = campaignByName.get(normalizeKey(raw)) ?? campaignByName.get(normalizeKey(raw.replace(/\+/g, " ")));
      return ids && ids.size === 1 ? [...ids][0] : null;
    };
    // Ad sets: the ad id of the link gives the ad set; a name shared by ads of several ad sets is ambiguous (null)
    const adsetOfAd = new Map<string, string>();
    for (const a of [...current, ...recent3Rows, ...previous]) if (a.adsetId && !adsetOfAd.has(a.adId)) adsetOfAd.set(a.adId, a.adsetId);
    const adsetIdOf = (campaign: string | null, content: string | null): string | null => {
      const exact = adsetOfAd.get((content ?? "").trim());
      if (exact) return exact;
      const ad = resolveAd(index, campaign, content);
      if (!ad) return null;
      const ids = new Set(ad.refs.map((r) => adsetOfAd.get(r.adId)).filter(Boolean));
      return ids.size === 1 ? ([...ids][0] as string) : null;
    };
    const adsetAggs = new Map<string, AdAgg>();
    const keyOf = (campaign: string | null, content: string | null) => {
      const ad = resolveAd(index, campaign, content);
      if (ad) return { key: `ad:${ad.groupKey}`, adIds: ad.refs.map((r) => r.adId), name: ad.refs[0].adName || ad.refs[0].adId, campaign: ad.refs[0].campaignName };
      if (!content && !campaign) return null;
      return { key: `txt:${campaign ?? ""}|${content ?? ""}`, adIds: [] as string[], name: content || "(fără reclamă în link)", campaign: campaign || "(fără campanie)" };
    };
    for (const v of visits) {
      const page = pageFunnel.get(v.slug) ?? { visits: 0, formSeen: 0, started: 0, ordered: 0 };
      page.visits += 1;
      if (v.form_seen) page.formSeen += 1;
      if (v.form_started) page.started += 1;
      if (v.ordered) page.ordered += 1;
      pageFunnel.set(v.slug, page);

      const cid = campaignIdOf(v.utm_campaign, v.utm_content);
      const isRecent = hasRecent3 && v.ordered && bucharestDateKey(new Date(v.created_at)) >= from3;
      if (isRecent && cid) bump(recentOrders, `camp:${cid}`);
      const sid = adsetIdOf(v.utm_campaign, v.utm_content);
      if (isRecent && sid) bump(recentOrders, `adset:${sid}`);
      if (sid) {
        const a = adsetAggs.get(sid) ?? emptyAgg();
        a.visits += 1;
        if (v.form_seen) a.formSeen += 1;
        if (v.form_started) a.started += 1;
        if (v.ordered) a.ordered += 1;
        a.slugs.set(v.slug, (a.slugs.get(v.slug) ?? 0) + 1);
        adsetAggs.set(sid, a);
      }
      if (cid) {
        const c = campaignAggs.get(cid) ?? emptyAgg();
        c.visits += 1;
        if (v.form_seen) c.formSeen += 1;
        if (v.form_started) c.started += 1;
        if (v.ordered) c.ordered += 1;
        c.slugs.set(v.slug, (c.slugs.get(v.slug) ?? 0) + 1);
        campaignAggs.set(cid, c);
      }

      const k = keyOf(v.utm_campaign, v.utm_content);
      if (!k) continue;
      if (isRecent) bump(recentOrders, k.key);
      const entry = aggs.get(k.key) ?? { agg: emptyAgg(), adIds: k.adIds, name: k.name, campaign: k.campaign, campaignId: cid };
      entry.agg.visits += 1;
      if (v.form_seen) entry.agg.formSeen += 1;
      if (v.form_started) entry.agg.started += 1;
      if (v.ordered) entry.agg.ordered += 1;
      entry.agg.slugs.set(v.slug, (entry.agg.slugs.get(v.slug) ?? 0) + 1);
      aggs.set(k.key, entry);
    }

    const prevOrders = new Map<string, number>();
    const prevCampaignOrders = new Map<string, number>();
    const prevAdsetOrders = new Map<string, number>();
    for (const v of prevVisits) {
      if (!v.ordered) continue;
      const cid = campaignIdOf(v.utm_campaign, v.utm_content);
      if (cid) prevCampaignOrders.set(cid, (prevCampaignOrders.get(cid) ?? 0) + 1);
      const sid = adsetIdOf(v.utm_campaign, v.utm_content);
      if (sid) prevAdsetOrders.set(sid, (prevAdsetOrders.get(sid) ?? 0) + 1);
      const k = keyOf(v.utm_campaign, v.utm_content);
      if (k) prevOrders.set(k.key, (prevOrders.get(k.key) ?? 0) + 1);
    }

    const sumOf = (map: Map<string, MetaAdInsightRow>, ids: string[]) => ids.reduce((sum, id) => sum + (map.get(id)?.spend ?? 0), 0);
    const rows = [...aggs.entries()].map(([key, { agg, adIds, name, campaign, campaignId }]) => {
      const adsets = [...new Set(adIds.map((id) => metaById.get(id)?.adsetName).filter(Boolean))] as string[];
      const adsetIds = [...new Set(adIds.map((id) => adsetOfAd.get(id)).filter(Boolean))] as string[];
      const slug = [...agg.slugs.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      const product = productOfPage.get(slug) ?? null;
      const thresholds = product ? thresholdsOf.get(product) ?? null : null;
      const spend = sumOf(metaById, adIds);
      const knownStatuses = adIds.map((id) => statuses[id]).filter(Boolean);
      const active = knownStatuses.length > 0 ? knownStatuses.some((st) => st === "ACTIVE") : null;
      const recent3 = hasRecent3 ? { spend: sumOf(recentMetaById, adIds), orders: recentOrders.get(key) ?? 0 } : null;
      const verdict = judgeAd({ spend, visits: agg.visits, orders: agg.ordered, active, thresholds, recent3, stopOnRecent3: false });
      const trend = cpaTrend(spend, agg.ordered, sumOf(prevMetaById, adIds), prevOrders.get(key) ?? 0);
      return {
        key,
        name,
        campaign,
        campaignId,
        adset: adsets.length === 1 ? adsets[0] : adsets.length > 1 ? `${adsets.length} grupuri de reclame` : "",
        adsetId: adsetIds.length === 1 ? adsetIds[0] : null,
        slug,
        product,
        active,
        spend,
        visits: agg.visits,
        formSeen: agg.formSeen,
        started: agg.started,
        ordered: agg.ordered,
        cpa: agg.ordered > 0 && spend > 0 ? spend / agg.ordered : null,
        cpaMax: thresholds?.cpaMax ?? null,
        scaleBelow: thresholds?.scaleBelow ?? null,
        stopAbove: thresholds?.stopAbove ?? null,
        verdict,
        trend: trend.trend,
        trendPct: trend.changePct,
        recent3,
        diagnosis: diagnose(agg, pageFunnel.get(slug) ?? agg),
      };
    });

    // Spend of ads that sent nobody to the own pages (other pages / stores): not judged, shown as a note
    const matchedIds = new Set([...aggs.values()].flatMap((e) => e.adIds));
    const other = current.filter((a) => a.spend > 0 && !matchedIds.has(a.adId)).sort((a, b) => b.spend - a.spend);

    const matchedAdIds = new Set([...aggs.values()].flatMap((e) => e.adIds));
    const campaigns = [...campaignAggs.entries()].map(([cid, agg]) => {
      const inCampaign = current.filter((a) => a.campaignId === cid);
      const spend = inCampaign.reduce((sum, a) => sum + a.spend, 0);
      const prevSpend = previous.filter((a) => a.campaignId === cid).reduce((sum, a) => sum + a.spend, 0);
      const slug = [...agg.slugs.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      const product = productOfPage.get(slug) ?? null;
      const thresholds = product ? thresholdsOf.get(product) ?? null : null;
      const known = [...current, ...previous].filter((a) => a.campaignId === cid).map((a) => statuses[a.adId]).filter(Boolean);
      const active = known.length > 0 ? known.some((st) => st === "ACTIVE") : null;
      const recent3 = hasRecent3 ? { spend: recent3Rows.filter((a) => a.campaignId === cid).reduce((sum, a) => sum + a.spend, 0), orders: recentOrders.get(`camp:${cid}`) ?? 0 } : null;
      const budgetChange = budgetChangeOf(cid);
      const cooldown = budgetChange?.active ? { changedOn: budgetChange.date, until: budgetChange.until, oldBudget: budgetChange.oldBudget, newBudget: budgetChange.newBudget } : null;
      // A campaign created in the last 3 days (the day of creation counts) is too young to be stopped or scaled
      const createdOn = campaignInfo[cid]?.createdTime ? bucharestDateKey(new Date(campaignInfo[cid].createdTime as string)) : null;
      const launchedOn = createdOn && createdOn > shiftDateKey(todayKey, -3) ? createdOn : null;
      const verdict = judgeAd({ spend, visits: agg.visits, orders: agg.ordered, active, thresholds, minOrdersScale: 10, scaleOnRecent3: true, dailyBudget: campaignInfo[cid]?.dailyBudget ?? null, launchedOn, recent3, cooldown });
      const trend = cpaTrend(spend, agg.ordered, prevSpend, prevCampaignOrders.get(cid) ?? 0);
      // Just above the scale threshold (up to 5%) while everything else for scaling holds: the email points it out, the verdict stays "watch"
      const cpa3 = recent3 && recent3.orders > 0 ? recent3.spend / recent3.orders : null;
      const nearScale =
        verdict.code === "watch" && thresholds !== null && cpa3 !== null && recent3 !== null && agg.ordered > 0 &&
        cpa3 >= thresholds.scaleBelow && cpa3 <= thresholds.scaleBelow * 1.05 &&
        recent3.orders >= minOrders3ForScale(campaignInfo[cid]?.dailyBudget ?? null, thresholds.scaleBelow) &&
        spend / agg.ordered < thresholds.cpaMax && !cooldown && !launchedOn;
      const idle = inCampaign.filter((a) => a.spend > 0 && !matchedAdIds.has(a.adId));
      return {
        key: cid,
        kind: "campaign" as const,
        parent: null as string | null,
        // false = the ad sets have their own budgets (ABO): the decision is taken per ad set (see `adsets`)
        isAbo: campaignInfo[cid] ? !campaignInfo[cid].campaignBudget : false,
        dailyBudget: campaignInfo[cid]?.dailyBudget ?? null,
        name: campaignNames.get(cid) ?? cid,
        slug,
        product,
        active,
        spend,
        visits: agg.visits,
        formSeen: agg.formSeen,
        started: agg.started,
        ordered: agg.ordered,
        cpa: agg.ordered > 0 && spend > 0 ? spend / agg.ordered : null,
        cpaMax: thresholds?.cpaMax ?? null,
        scaleBelow: thresholds?.scaleBelow ?? null,
        stopAbove: thresholds?.stopAbove ?? null,
        verdict,
        nearScale,
        trend: trend.trend,
        trendPct: trend.changePct,
        recent3,
        budgetChange,
        adCount: inCampaign.filter((a) => a.spend > 0).length,
        idleAds: { count: idle.length, spend: idle.reduce((sum, a) => sum + a.spend, 0) },
      };
    });
    campaigns.sort((a, b) => b.spend - a.spend);

    // Ad sets of ABO campaigns: the budget is set on the ad set, so scale / stop is decided here, with the same rules
    // as for campaigns (3-day CPA, orders needed for the budget, cooldown after a budget change)
    const adsetCampaign = new Map<string, string>();
    const adsetNames = new Map<string, string>();
    for (const a of [...current, ...recent3Rows, ...previous]) {
      if (!a.adsetId) continue;
      adsetCampaign.set(a.adsetId, a.campaignId);
      if (a.adsetName) adsetNames.set(a.adsetId, a.adsetName);
    }
    const adsets = [...adsetAggs.entries()].flatMap(([sid, agg]) => {
      const cid = adsetInfo[sid]?.campaignId ?? adsetCampaign.get(sid);
      if (!cid || !campaignInfo[cid] || campaignInfo[cid].campaignBudget) return [];
      const inAdset = current.filter((a) => a.adsetId === sid);
      const spend = inAdset.reduce((sum, a) => sum + a.spend, 0);
      const prevSpend = previous.filter((a) => a.adsetId === sid).reduce((sum, a) => sum + a.spend, 0);
      const slug = [...agg.slugs.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      const product = productOfPage.get(slug) ?? null;
      const thresholds = product ? thresholdsOf.get(product) ?? null : null;
      const known = [...current, ...previous].filter((a) => a.adsetId === sid).map((a) => statuses[a.adId]).filter(Boolean);
      const active = known.length > 0 ? known.some((st) => st === "ACTIVE") : null;
      const recent3 = hasRecent3 ? { spend: recent3Rows.filter((a) => a.adsetId === sid).reduce((sum, a) => sum + a.spend, 0), orders: recentOrders.get(`adset:${sid}`) ?? 0 } : null;
      const budgetChange = budgetChangeOf(sid);
      const cooldown = budgetChange?.active ? { changedOn: budgetChange.date, until: budgetChange.until, oldBudget: budgetChange.oldBudget, newBudget: budgetChange.newBudget } : null;
      const createdOn = adsetInfo[sid]?.createdTime ? bucharestDateKey(new Date(adsetInfo[sid].createdTime as string)) : null;
      const launchedOn = createdOn && createdOn > shiftDateKey(todayKey, -3) ? createdOn : null;
      const dailyBudget = adsetInfo[sid]?.dailyBudget ?? null;
      const verdict = judgeAd({ spend, visits: agg.visits, orders: agg.ordered, active, thresholds, scaleOnRecent3: true, dailyBudget, minOrders3Floor: SCALE_3D_MIN_ORDERS_ADSET, launchedOn, recent3, cooldown });
      const trend = cpaTrend(spend, agg.ordered, prevSpend, prevAdsetOrders.get(sid) ?? 0);
      const cpa3 = recent3 && recent3.orders > 0 ? recent3.spend / recent3.orders : null;
      const nearScale =
        verdict.code === "watch" && thresholds !== null && cpa3 !== null && recent3 !== null && agg.ordered > 0 &&
        cpa3 >= thresholds.scaleBelow && cpa3 <= thresholds.scaleBelow * 1.05 &&
        recent3.orders >= minOrders3ForScale(dailyBudget, thresholds.scaleBelow, SCALE_3D_MIN_ORDERS_ADSET) &&
        spend / agg.ordered < thresholds.cpaMax && !cooldown && !launchedOn;
      return [{
        key: sid,
        kind: "adset" as const,
        parent: campaignNames.get(cid) ?? null,
        isAbo: true,
        dailyBudget,
        name: adsetNames.get(sid) ?? sid,
        slug,
        product,
        active,
        spend,
        visits: agg.visits,
        formSeen: agg.formSeen,
        started: agg.started,
        ordered: agg.ordered,
        cpa: agg.ordered > 0 && spend > 0 ? spend / agg.ordered : null,
        cpaMax: thresholds?.cpaMax ?? null,
        scaleBelow: thresholds?.scaleBelow ?? null,
        stopAbove: thresholds?.stopAbove ?? null,
        verdict,
        nearScale,
        trend: trend.trend,
        trendPct: trend.changePct,
        recent3,
        budgetChange,
        adCount: inAdset.filter((a) => a.spend > 0).length,
        idleAds: { count: 0, spend: 0 },
      }];
    });
    adsets.sort((a, b) => b.spend - a.spend);

    rows.sort((a, b) => b.spend - a.spend || b.visits - a.visits);
    return {
      connected: true as const,
      rows,
      campaigns,
      adsets,
      otherSpend: { total: other.reduce((sum, a) => sum + a.spend, 0), count: other.length, top: other.slice(0, 14).map((a) => ({ name: a.adName, campaign: a.campaignName, spend: a.spend })) },
    };
  } catch (error) {
    console.error("[Pages Stats] ads failed:", error);
    return { connected: true as const, error: error instanceof Error ? error.message : "Nu am putut citi reclamele de la Meta", rows: [], campaigns: [], adsets: [] };
  }
}



/** The same 7 closed days (ending yesterday) the daily email judges, with the visits already loaded: used by the email and the Break-even screen. */
export async function loadAdsReport(organizationId: string, now = new Date()) {
  const today = bucharestDateKey(now);
  const to = shiftDateKey(today, -1);
  const from = shiftDateKey(to, -6);
  const visits = await fetchAdsVisits(organizationId, from, to);
  const ads = await buildAds(organizationId, from, to, visits);
  return { ads, from, to, from3: shiftDateKey(to, -2) };
}

/** Visits of a period in the shape the per-ad analysis needs (used by the daily report). */
export async function fetchAdsVisits(organizationId: string, from: string, to: string): Promise<AdsVisit[]> {
  const rows: AdsVisit[] = [];
  for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
    const { data, error } = await supabaseAdmin
      .from("page_visits")
      .select("created_at, slug, utm_campaign, utm_content, form_seen, form_started, ordered")
      .eq("organization_id", organizationId)
      .gte("created_at", bucharestDayStartIso(from))
      .lte("created_at", bucharestDayEndIso(to))
      .order("created_at", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as AdsVisit[]));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}
