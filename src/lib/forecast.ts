import type { CampaignRecord, SaleRecord } from "./db";

export interface MonthlyAggregate {
  month: string;
  flatUnits: number;
  plotUnits: number;
  totalUnits: number;
  flatRevenueLakhs: number;
  plotRevenueLakhs: number;
  totalRevenueLakhs: number;
  enquiries: number;
  siteVisits: number;
  igReach: number;
  igPostsCount: number;
  trackedPostReach?: number;
  trackedPostLikes?: number;
  trackedPostComments?: number;
  trackedCampaignsCount?: number;
}

export interface TrackedPostSummary {
  id: number;
  propertyTitle: string;
  propertyType: "flat" | "plot";
  contentType: "post" | "reel";
  publishMode: "live" | "sandbox" | null;
  month: string;
  reach: number;
  likes: number;
  comments: number;
  mediaUrl: string;
  igPermalink: string | null;
}

export interface LivePostInsightsSummary {
  totalPublished: number;
  livePostsCount: number;
  sandboxPostsCount: number;
  totalTrackedReach: number;
  totalTrackedLikes: number;
  totalTrackedComments: number;
  engagementRatePct: number | null;
  avgReachPerPost: number;
  latestTrackedMonth: string | null;
  latestMonthTrackedReach: number;
  estimatedIncrementalUnits: number | null;
  insightsNotice: string;
  trackedMonthly: Array<{
    month: string;
    postsCount: number;
    reelsCount: number;
    reach: number;
    likes: number;
    comments: number;
  }>;
  topTrackedPosts: TrackedPostSummary[];
}

export interface ForecastPoint {
  month: string;
  predictedFlats: number;
  predictedPlots: number;
  predictedUnits: number;
  assumedIgReach: number;
  predictedRevenueLakhs: number;
  lowRevenueLakhs: number;
  highRevenueLakhs: number;
}

export interface SalesForecastSummary {
  hasEnoughData: boolean;
  dataStatus: "ok" | "limited" | "empty";
  dataWarning: string | null;
  monthsCount: number;
  recordsCount: number;
  history: MonthlyAggregate[];
  forecast: ForecastPoint[];
  nextQuarterUnits: number;
  nextQuarterRevenueLakhs: number;
  flatGrowthPct: number | null;
  plotGrowthPct: number | null;
  reachCorrelationR: number | null;
  rSquared: number | null;
  maeUnits: number | null;
  unitsPer10kReach: number | null;
  avgMonthlyReach: number;
  lastMonthReach: number;
  plannedMonthlyReach: number;
  reachToEnquiryPct: number | null;
  enquiryToVisitPct: number | null;
  visitToBookingPct: number | null;
  modelBasis: string;
  recommendedMix: string;
  postInsights: LivePostInsightsSummary;
}

function addMonths(ym: string, offset: number): string {
  const [yStr, mStr] = ym.split("-");
  const y = Number(yStr);
  const m = Number(mStr) - 1 + offset;
  const dt = new Date(Date.UTC(y, m, 1));
  const outY = dt.getUTCFullYear();
  const outM = String(dt.getUTCMonth() + 1).padStart(2, "0");
  return `${outY}-${outM}`;
}

function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 2) return null;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den === 0 ? null : Math.round((num / den) * 100) / 100;
}

/**
 * Solves 3x3 OLS multivariate linear regression strictly from >= 3 historical months:
 *   y = b0 + b1 * monthIdx + b2 * (igReach / 10000)
 */
function fitMultivariateUnitsModel(history: MonthlyAggregate[]): {
  b0: number;
  b1Time: number;
  b2ReachPer10k: number;
  rSquared: number | null;
  maeUnits: number | null;
} {
  const n = history.length;
  const A = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const B = [0, 0, 0];

  for (let i = 0; i < n; i++) {
    const x0 = 1;
    const x1 = i;
    const x2 = history[i].igReach / 10000;
    const y = history[i].totalUnits;
    const x = [x0, x1, x2];
    for (let r = 0; r < 3; r++) {
      B[r] += x[r] * y;
      for (let c = 0; c < 3; c++) {
        A[r][c] += x[r] * x[c];
      }
    }
  }

  // Tiny ridge stabilization only to avoid singular matrix when predictors are collinear
  A[1][1] += 0.05;
  A[2][2] += 0.05;

  const M = A.map((row, idx) => [...row, B[idx]]);
  for (let col = 0; col < 3; col++) {
    let pivot = col;
    for (let row = col + 1; row < 3; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const div = M[col][col] || 1e-6;
    for (let c = col; c < 4; c++) M[col][c] /= div;
    for (let row = 0; row < 3; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let c = col; c < 4; c++) {
        M[row][c] -= factor * M[col][c];
      }
    }
  }

  const b0 = M[0][3];
  const b1Time = M[1][3];
  const b2ReachPer10k = M[2][3];

  // Compute real in-sample R^2 and Mean Absolute Error
  const meanY = history.reduce((a, h) => a + h.totalUnits, 0) / n;
  let ssRes = 0;
  let ssTot = 0;
  let absErrSum = 0;
  for (let i = 0; i < n; i++) {
    const pred = Math.max(0, b0 + b1Time * i + b2ReachPer10k * (history[i].igReach / 10000));
    const err = history[i].totalUnits - pred;
    ssRes += err * err;
    ssTot += (history[i].totalUnits - meanY) ** 2;
    absErrSum += Math.abs(err);
  }
  const rSquared = ssTot > 0 ? Math.max(0, Math.round((1 - ssRes / ssTot) * 100) / 100) : null;
  const maeUnits = Math.round((absErrSum / n) * 100) / 100;

  return { b0, b1Time, b2ReachPer10k, rSquared, maeUnits };
}

export function aggregateMonthlySales(sales: SaleRecord[]): MonthlyAggregate[] {
  const byMonth = new Map<string, MonthlyAggregate>();
  for (const s of sales) {
    const existing = byMonth.get(s.month) || {
      month: s.month,
      flatUnits: 0,
      plotUnits: 0,
      totalUnits: 0,
      flatRevenueLakhs: 0,
      plotRevenueLakhs: 0,
      totalRevenueLakhs: 0,
      enquiries: 0,
      siteVisits: 0,
      igReach: 0,
      igPostsCount: 0,
    };
    if (s.property_type === "flat") {
      existing.flatUnits += Number(s.units_sold);
      existing.flatRevenueLakhs += Number(s.revenue_lakhs);
    } else {
      existing.plotUnits += Number(s.units_sold);
      existing.plotRevenueLakhs += Number(s.revenue_lakhs);
    }
    existing.totalUnits += Number(s.units_sold);
    existing.totalRevenueLakhs += Number(s.revenue_lakhs);
    existing.enquiries += Number(s.enquiries);
    existing.siteVisits += Number(s.site_visits);
    existing.igReach += Number(s.ig_reach || 0);
    existing.igPostsCount += Number(s.ig_posts_count || 0);
    byMonth.set(s.month, existing);
  }
  return Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));
}

export function aggregateCampaignInsights(campaigns: CampaignRecord[]) {
  const published = campaigns.filter(
    (c) => c.status === "published" || Number(c.ig_reach || 0) > 0 || Number(c.ig_likes || 0) > 0
  );

  const byMonth = new Map<
    string,
    { month: string; postsCount: number; reelsCount: number; reach: number; likes: number; comments: number }
  >();

  let livePostsCount = 0;
  let sandboxPostsCount = 0;
  let totalTrackedReach = 0;
  let totalTrackedLikes = 0;
  let totalTrackedComments = 0;

  const topTrackedPosts: TrackedPostSummary[] = [];

  for (const c of published) {
    const ymRaw = (c.published_at || c.created_at || "").slice(0, 7);
    const month = /^\d{4}-\d{2}$/.test(ymRaw) ? ymRaw : "2026-12";
    const reach = Number(c.ig_reach || 0);
    const likes = Number(c.ig_likes || 0);
    const comments = Number(c.ig_comments || 0);

    if (c.publish_mode === "live") livePostsCount++;
    else if (c.status === "published") sandboxPostsCount++;

    totalTrackedReach += reach;
    totalTrackedLikes += likes;
    totalTrackedComments += comments;

    const bucket = byMonth.get(month) || {
      month,
      postsCount: 0,
      reelsCount: 0,
      reach: 0,
      likes: 0,
      comments: 0,
    };
    if (c.content_type === "reel") bucket.reelsCount++;
    else bucket.postsCount++;
    bucket.reach += reach;
    bucket.likes += likes;
    bucket.comments += comments;
    byMonth.set(month, bucket);

    topTrackedPosts.push({
      id: c.id,
      propertyTitle: c.property_title,
      propertyType: c.property_type,
      contentType: c.content_type,
      publishMode: c.publish_mode,
      month,
      reach,
      likes,
      comments,
      mediaUrl: c.media_url,
      igPermalink: c.ig_permalink,
    });
  }

  topTrackedPosts.sort((a, b) => b.reach + b.likes * 10 - (a.reach + a.likes * 10) || b.id - a.id);

  const trackedMonthly = Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));
  const latest = trackedMonthly.length > 0 ? trackedMonthly[trackedMonthly.length - 1] : null;
  const totalPublished = published.length;
  const engagementRatePct =
    totalTrackedReach > 0
      ? Math.round(((totalTrackedLikes + totalTrackedComments) / totalTrackedReach) * 1000) / 10
      : null;
  const avgReachPerPost = totalPublished > 0 ? Math.round(totalTrackedReach / totalPublished) : 0;

  let insightsNotice = "";
  if (totalPublished === 0) {
    insightsNotice =
      "No posts or reels have been published from Content Studio yet. Publish campaigns to track live IG insights inside Sales Prediction.";
  } else if (livePostsCount === 0) {
    insightsNotice = `${totalPublished} campaign(s) published in Sandbox Mode. Live Meta Graph API reach is 0 until live Instagram posts are synced.`;
  } else if (totalTrackedReach === 0 && (totalTrackedLikes > 0 || totalTrackedComments > 0)) {
    insightsNotice = `Tracking ${totalTrackedLikes} like(s) and ${totalTrackedComments} comment(s) across ${livePostsCount} live Instagram post(s). Reach/Views require the "instagram_manage_insights" permission on your Meta token.`;
  } else if (totalTrackedReach === 0) {
    insightsNotice = `${livePostsCount} live Instagram post(s) detected, but Reach is currently 0. Click "Sync Live Post Insights" to pull Meta metrics.`;
  } else {
    insightsNotice = `Actively tracking ${livePostsCount} live Instagram post(s) with ${totalTrackedReach.toLocaleString()} reach, ${totalTrackedLikes} likes, and ${totalTrackedComments} comments.`;
  }

  return {
    byMonth,
    summary: {
      totalPublished,
      livePostsCount,
      sandboxPostsCount,
      totalTrackedReach,
      totalTrackedLikes,
      totalTrackedComments,
      engagementRatePct,
      avgReachPerPost,
      latestTrackedMonth: latest?.month || null,
      latestMonthTrackedReach: latest?.reach || 0,
      estimatedIncrementalUnits: null,
      insightsNotice,
      trackedMonthly,
      topTrackedPosts: topTrackedPosts.slice(0, 25),
    } satisfies LivePostInsightsSummary,
  };
}

export function computeSalesForecast(
  sales: SaleRecord[],
  horizonMonths = 3,
  plannedMonthlyReachOverride?: number,
  campaigns: CampaignRecord[] = []
): SalesForecastSummary {
  const { byMonth: campByMonth, summary: postInsights } = aggregateCampaignInsights(campaigns);
  const history = aggregateMonthlySales(sales).map((h) => {
    const tracked = campByMonth.get(h.month);
    const trackedReach = tracked?.reach || 0;
    return {
      ...h,
      igReach: Math.max(h.igReach, trackedReach > 0 ? h.igReach + trackedReach : h.igReach),
      igPostsCount: h.igPostsCount + (tracked ? tracked.postsCount + tracked.reelsCount : 0),
      trackedPostReach: trackedReach,
      trackedPostLikes: tracked?.likes || 0,
      trackedPostComments: tracked?.comments || 0,
      trackedCampaignsCount: tracked ? tracked.postsCount + tracked.reelsCount : 0,
    };
  });
  const monthsCount = history.length;

  const totalReach = history.reduce((a, h) => a + h.igReach, 0);
  const totalEnq = history.reduce((a, h) => a + h.enquiries, 0);
  const totalVisits = history.reduce((a, h) => a + h.siteVisits, 0);
  const totalUnitsAll = history.reduce((a, h) => a + h.totalUnits, 0);

  const avgMonthlyReach = monthsCount > 0 ? Math.round(totalReach / monthsCount) : 0;
  const lastMonthReach = monthsCount > 0 ? history[monthsCount - 1].igReach : 0;
  const liveBaselineReach =
    postInsights.latestMonthTrackedReach > 0
      ? Math.max(lastMonthReach, postInsights.latestMonthTrackedReach)
      : lastMonthReach;
  const plannedMonthlyReach =
    plannedMonthlyReachOverride && plannedMonthlyReachOverride > 0
      ? plannedMonthlyReachOverride
      : liveBaselineReach;

  const reachToEnquiryPct =
    totalReach > 0 ? Math.round((totalEnq / totalReach) * 10000) / 100 : null;
  const enquiryToVisitPct =
    totalEnq > 0 ? Math.round((totalVisits / totalEnq) * 1000) / 10 : null;
  const visitToBookingPct =
    totalVisits > 0 ? Math.round((totalUnitsAll / totalVisits) * 1000) / 10 : null;

  // Never fabricate forecasts when real historical records are empty or < 3 months
  if (monthsCount === 0) {
    return {
      hasEnoughData: false,
      dataStatus: "empty",
      dataWarning:
        "No historical sales records found in the database. Log real monthly bookings in Sales Analysis to generate a forecast.",
      monthsCount: 0,
      recordsCount: sales.length,
      history: [],
      forecast: [],
      nextQuarterUnits: 0,
      nextQuarterRevenueLakhs: 0,
      flatGrowthPct: null,
      plotGrowthPct: null,
      reachCorrelationR: null,
      rSquared: null,
      maeUnits: null,
      unitsPer10kReach: null,
      avgMonthlyReach: 0,
      lastMonthReach: 0,
      plannedMonthlyReach: 0,
      reachToEnquiryPct: null,
      enquiryToVisitPct: null,
      visitToBookingPct: null,
      modelBasis:
        "Waiting for historical sales records in the database. No synthetic or placeholder forecast is generated.",
      recommendedMix:
        "Log at least 3 months of Flat & Plot sales in Sales Analysis to unlock data-driven channel recommendations.",
      postInsights,
    };
  }

  if (monthsCount < 3) {
    return {
      hasEnoughData: false,
      dataStatus: "limited",
      dataWarning: `Insufficient historical data for regression: found ${monthsCount} month(s) (${sales.length} record(s)). At least 3 distinct months of sales data are required for a reliable trend forecast.`,
      monthsCount,
      recordsCount: sales.length,
      history,
      forecast: [],
      nextQuarterUnits: 0,
      nextQuarterRevenueLakhs: 0,
      flatGrowthPct: null,
      plotGrowthPct: null,
      reachCorrelationR: pearsonCorrelation(
        history.map((h) => h.igReach),
        history.map((h) => h.totalUnits)
      ),
      rSquared: null,
      maeUnits: null,
      unitsPer10kReach: null,
      avgMonthlyReach,
      lastMonthReach,
      plannedMonthlyReach,
      reachToEnquiryPct,
      enquiryToVisitPct,
      visitToBookingPct,
      modelBasis: `Found ${monthsCount} historical month(s) (${totalUnitsAll} units sold). Add ${3 - monthsCount} more month(s) in Sales Analysis to compute a valid regression forecast.`,
      recommendedMix:
        "Continue logging monthly Flat & Plot sales and Instagram reach to unlock predictive mix recommendations.",
      postInsights,
    };
  }

  const lastMonth = history[monthsCount - 1].month;
  const { b0, b1Time, b2ReachPer10k, rSquared, maeUnits } = fitMultivariateUnitsModel(history);
  const reachCorrelationR = pearsonCorrelation(
    history.map((h) => h.igReach),
    history.map((h) => h.totalUnits)
  );

  const totalFlatUnits = history.reduce((a, h) => a + h.flatUnits, 0);
  const totalPlotUnits = history.reduce((a, h) => a + h.plotUnits, 0);
  const flatShare = totalUnitsAll > 0 ? totalFlatUnits / totalUnitsAll : 0;

  const avgFlatPrice =
    totalFlatUnits > 0
      ? history.reduce((a, h) => a + h.flatRevenueLakhs, 0) / totalFlatUnits
      : 0;
  const avgPlotPrice =
    totalPlotUnits > 0
      ? history.reduce((a, h) => a + h.plotRevenueLakhs, 0) / totalPlotUnits
      : 0;

  const forecast: ForecastPoint[] = [];
  const marginPct = maeUnits !== null && totalUnitsAll > 0
    ? Math.min(0.25, Math.max(0.08, (maeUnits * monthsCount) / totalUnitsAll))
    : 0.12;

  for (let i = 1; i <= horizonMonths; i++) {
    const idx = monthsCount - 1 + i;
    const stepReach = Math.round(plannedMonthlyReach * (1 + (i - 1) * 0.03));
    const rawUnits = Math.max(0, b0 + b1Time * idx + b2ReachPer10k * (stepReach / 10000));
    const predictedUnits = Math.round(rawUnits * 10) / 10;
    const predictedFlats = Math.round(predictedUnits * flatShare * 10) / 10;
    const predictedPlots = Math.round((predictedUnits - predictedFlats) * 10) / 10;
    const predictedRevenueLakhs = Math.round(
      predictedFlats * avgFlatPrice + predictedPlots * avgPlotPrice
    );

    forecast.push({
      month: addMonths(lastMonth, i),
      predictedFlats,
      predictedPlots,
      predictedUnits,
      assumedIgReach: stepReach,
      predictedRevenueLakhs,
      lowRevenueLakhs: Math.round(predictedRevenueLakhs * (1 - marginPct)),
      highRevenueLakhs: Math.round(predictedRevenueLakhs * (1 + marginPct)),
    });
  }

  const nextQuarterUnits = Math.round(
    forecast.slice(0, 3).reduce((acc, f) => acc + f.predictedUnits, 0) * 10
  ) / 10;
  const nextQuarterRevenueLakhs = forecast
    .slice(0, 3)
    .reduce((acc, f) => acc + f.predictedRevenueLakhs, 0);

  const firstFlat = history[0].flatUnits;
  const lastFlat = history[monthsCount - 1].flatUnits;
  const flatGrowthPct = firstFlat > 0 ? Math.round(((lastFlat - firstFlat) / firstFlat) * 100) : null;

  const firstPlot = history[0].plotUnits;
  const lastPlot = history[monthsCount - 1].plotUnits;
  const plotGrowthPct = firstPlot > 0 ? Math.round(((lastPlot - firstPlot) / firstPlot) * 100) : null;

  const unitsPer10kReach = Math.round(b2ReachPer10k * 100) / 100;
  const estimatedIncrementalUnits =
    postInsights.totalTrackedReach > 0 && unitsPer10kReach > 0
      ? Math.round((postInsights.totalTrackedReach / 10000) * unitsPer10kReach * 10) / 10
      : null;

  const modelBasis = `Multivariate OLS regression fitted on ${monthsCount} real historical months (${sales.length} sales entries, ${history[0].month} to ${lastMonth}) + ${postInsights.totalPublished} tracked UI campaign(s) (${postInsights.totalTrackedReach.toLocaleString()} live IG reach). Fit R²=${rSquared ?? "N/A"}, MAE=±${maeUnits ?? "N/A"} units/mo, IG Reach correlation r=${reachCorrelationR ?? "N/A"}.`;

  const recommendedMix =
    (plotGrowthPct ?? 0) >= (flatGrowthPct ?? 0)
      ? `Plot unit momentum (+${plotGrowthPct ?? 0}%) outpaces Flats (+${flatGrowthPct ?? 0}%). Prioritize 55% Reels for Plots & 45% for high-ticket Flats.`
      : `Flat unit momentum (+${flatGrowthPct ?? 0}%) leads Plots (+${plotGrowthPct ?? 0}%). Prioritize 60% Reels for Flats & 40% for weekend Plot tours.`;

  return {
    hasEnoughData: true,
    dataStatus: "ok",
    dataWarning: null,
    monthsCount,
    recordsCount: sales.length,
    history,
    forecast,
    nextQuarterUnits,
    nextQuarterRevenueLakhs,
    flatGrowthPct,
    plotGrowthPct,
    reachCorrelationR,
    rSquared,
    maeUnits,
    unitsPer10kReach,
    avgMonthlyReach,
    lastMonthReach,
    plannedMonthlyReach,
    reachToEnquiryPct,
    enquiryToVisitPct,
    visitToBookingPct,
    modelBasis,
    recommendedMix,
    postInsights: {
      ...postInsights,
      estimatedIncrementalUnits,
    },
  };
}
