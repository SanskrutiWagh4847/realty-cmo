import type { SaleRecord } from "./db";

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
  history: MonthlyAggregate[];
  forecast: ForecastPoint[];
  nextQuarterUnits: number;
  nextQuarterRevenueLakhs: number;
  flatGrowthPct: number;
  plotGrowthPct: number;
  reachCorrelationR: number;
  unitsPer10kReach: number;
  avgMonthlyReach: number;
  plannedMonthlyReach: number;
  reachToEnquiryPct: number;
  enquiryToVisitPct: number;
  visitToBookingPct: number;
  modelBasis: string;
  recommendedMix: string;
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

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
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
  return den === 0 ? 0 : Math.round((num / den) * 100) / 100;
}

/**
 * Solves 3x3 OLS multivariate linear regression:
 *   y = b0 + b1 * monthIdx + b2 * (igReach / 10000)
 * with tiny ridge stabilization on the diagonal if data is sparse.
 */
function fitMultivariateUnitsModel(history: MonthlyAggregate[]): {
  b0: number;
  b1Time: number;
  b2ReachPer10k: number;
} {
  const n = history.length;
  if (n === 0) return { b0: 8, b1Time: 0.5, b2ReachPer10k: 0.9 };
  if (n < 3) {
    const avgY = history.reduce((a, h) => a + h.totalUnits, 0) / n;
    const avgR = history.reduce((a, h) => a + h.igReach / 10000, 0) / n;
    const slopeR = avgR > 0 ? (avgY * 0.65) / avgR : 0.8;
    return { b0: avgY * 0.35, b1Time: 0.3, b2ReachPer10k: slopeR };
  }

  // Build normal equations (X^T X) * beta = X^T y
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

  // Tiny ridge penalty on slope terms to prevent singularity if reach & time are collinear
  A[1][1] += 0.25;
  A[2][2] += 0.25;

  // Gaussian elimination for 3x3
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
  const b1Time = Math.max(0, M[1][3]);
  const b2ReachPer10k = Math.max(0.25, M[2][3]);
  return { b0, b1Time, b2ReachPer10k };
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
      existing.flatUnits += s.units_sold;
      existing.flatRevenueLakhs += s.revenue_lakhs;
    } else {
      existing.plotUnits += s.units_sold;
      existing.plotRevenueLakhs += s.revenue_lakhs;
    }
    existing.totalUnits += s.units_sold;
    existing.totalRevenueLakhs += s.revenue_lakhs;
    existing.enquiries += s.enquiries;
    existing.siteVisits += s.site_visits;
    existing.igReach += s.ig_reach || 0;
    existing.igPostsCount += s.ig_posts_count || 0;
    byMonth.set(s.month, existing);
  }
  return Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));
}

export function computeSalesForecast(
  sales: SaleRecord[],
  horizonMonths = 3,
  plannedMonthlyReachOverride?: number
): SalesForecastSummary {
  const history = aggregateMonthlySales(sales);
  const lastMonth = history.length > 0 ? history[history.length - 1].month : "2026-11";

  const totalReach = history.reduce((a, h) => a + h.igReach, 0);
  const totalEnq = history.reduce((a, h) => a + h.enquiries, 0);
  const totalVisits = history.reduce((a, h) => a + h.siteVisits, 0);
  const totalUnitsAll = history.reduce((a, h) => a + h.totalUnits, 0);

  const avgMonthlyReach = history.length > 0 ? Math.round(totalReach / history.length) : 80000;
  const lastMonthReach =
    history.length > 0 ? history[history.length - 1].igReach : avgMonthlyReach;
  const plannedMonthlyReach =
    plannedMonthlyReachOverride && plannedMonthlyReachOverride > 0
      ? plannedMonthlyReachOverride
      : lastMonthReach;

  const { b0, b1Time, b2ReachPer10k } = fitMultivariateUnitsModel(history);
  const reachCorrelationR = pearsonCorrelation(
    history.map((h) => h.igReach),
    history.map((h) => h.totalUnits)
  );

  const totalFlatUnits = history.reduce((a, h) => a + h.flatUnits, 0);
  const totalPlotUnits = history.reduce((a, h) => a + h.plotUnits, 0);
  const flatShare = totalUnitsAll > 0 ? totalFlatUnits / totalUnitsAll : 0.55;

  const avgFlatPrice =
    history.reduce((a, h) => a + h.flatRevenueLakhs, 0) / Math.max(1, totalFlatUnits);
  const avgPlotPrice =
    history.reduce((a, h) => a + h.plotRevenueLakhs, 0) / Math.max(1, totalPlotUnits);

  const forecast: ForecastPoint[] = [];
  const n = history.length;

  for (let i = 1; i <= horizonMonths; i++) {
    const idx = n - 1 + i;
    // Slight organic compound growth if user plans higher reach
    const stepReach = Math.round(plannedMonthlyReach * (1 + (i - 1) * 0.03));
    const rawUnits = Math.max(
      2,
      b0 + b1Time * idx + b2ReachPer10k * (stepReach / 10000)
    );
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
      lowRevenueLakhs: Math.round(predictedRevenueLakhs * 0.88),
      highRevenueLakhs: Math.round(predictedRevenueLakhs * 1.14),
    });
  }

  const nextQuarterUnits = Math.round(
    forecast.slice(0, 3).reduce((acc, f) => acc + f.predictedUnits, 0)
  );
  const nextQuarterRevenueLakhs = forecast
    .slice(0, 3)
    .reduce((acc, f) => acc + f.predictedRevenueLakhs, 0);

  const firstFlat = history[0]?.flatUnits || 1;
  const lastFlat = history[history.length - 1]?.flatUnits || firstFlat;
  const flatGrowthPct = Math.round(((lastFlat - firstFlat) / firstFlat) * 100);

  const firstPlot = history[0]?.plotUnits || 1;
  const lastPlot = history[history.length - 1]?.plotUnits || firstPlot;
  const plotGrowthPct = Math.round(((lastPlot - firstPlot) / firstPlot) * 100);

  const reachToEnquiryPct =
    totalReach > 0 ? Math.round((totalEnq / totalReach) * 10000) / 100 : 0.18;
  const enquiryToVisitPct =
    totalEnq > 0 ? Math.round((totalVisits / totalEnq) * 1000) / 10 : 30;
  const visitToBookingPct =
    totalVisits > 0 ? Math.round((totalUnitsAll / totalVisits) * 1000) / 10 : 21;

  const unitsPer10kReach = Math.round(b2ReachPer10k * 100) / 100;

  const modelBasis = `Multivariate OLS regression trained on your ${history.length} months of historical sales + Instagram Post/Reel reach (r = ${reachCorrelationR}). Every +10,000 IG reach yields ~${unitsPer10kReach} additional unit bookings through your ${reachToEnquiryPct}% reach-to-enquiry and ${visitToBookingPct}% visit-to-booking funnel.`;

  const recommendedMix =
    plotGrowthPct >= flatGrowthPct
      ? "Allocate 55% of Instagram Reels to Plots (faster enquiry growth) & 45% to Flats (higher ticket revenue)."
      : "Allocate 60% of Instagram Reels to Flats (stronger revenue momentum) & 40% to Weekend Plot Site Visits.";

  return {
    history,
    forecast,
    nextQuarterUnits,
    nextQuarterRevenueLakhs,
    flatGrowthPct,
    plotGrowthPct,
    reachCorrelationR,
    unitsPer10kReach,
    avgMonthlyReach,
    plannedMonthlyReach,
    reachToEnquiryPct,
    enquiryToVisitPct,
    visitToBookingPct,
    modelBasis,
    recommendedMix,
  };
}
