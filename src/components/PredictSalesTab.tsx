"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, Database, Info, Sparkles, TrendingUp } from "lucide-react";
import type { TabId } from "@/types/cmo";

interface MonthlyAggregate {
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

interface ForecastPoint {
  month: string;
  predictedFlats: number;
  predictedPlots: number;
  predictedUnits: number;
  assumedIgReach: number;
  predictedRevenueLakhs: number;
  lowRevenueLakhs: number;
  highRevenueLakhs: number;
}

interface PredictResponse {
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
}

export function PredictSalesTab({ onNavigate }: { onNavigate?: (tab: TabId) => void }) {
  const [horizon, setHorizon] = useState<3 | 6 | 9>(3);
  const [plannedReach, setPlannedReach] = useState<number | null>(null);
  const [data, setData] = useState<PredictResponse | null>(null);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const query =
      plannedReach && plannedReach > 0
        ? `/api/predict?horizon=${horizon}&reach=${plannedReach}`
        : `/api/predict?horizon=${horizon}`;
    fetch(query, {
      cache: "no-store",
      headers: { "ngrok-skip-browser-warning": "true" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: PredictResponse | null) => {
        if (!active || !d) return;
        setData(d);
        if (plannedReach === null && d.plannedMonthlyReach > 0) {
          setPlannedReach(d.plannedMonthlyReach);
        }
      });
    return () => {
      active = false;
    };
  }, [horizon, plannedReach]);

  const effectiveReach = plannedReach ?? data?.plannedMonthlyReach ?? 0;
  const baseReach = data?.avgMonthlyReach || 50000;
  const sliderMin = Math.max(5000, Math.round((baseReach * 0.5) / 5000) * 5000);
  const sliderMax = Math.max(50000, Math.round((baseReach * 2.5) / 10000) * 10000);

  const forecastList = data?.forecast || [];
  const totalPredFlats =
    Math.round(forecastList.reduce((acc, f) => acc + f.predictedFlats, 0) * 10) / 10;
  const totalPredPlots =
    Math.round(forecastList.reduce((acc, f) => acc + f.predictedPlots, 0) * 10) / 10;
  const totalPredUnits =
    Math.round(forecastList.reduce((acc, f) => acc + f.predictedUnits, 0) * 10) / 10;
  const totalPredRevenue = forecastList.reduce((acc, f) => acc + f.predictedRevenueLakhs, 0);
  const totalProjectedIgReach = forecastList.reduce((acc, f) => acc + f.assumedIgReach, 0);

  const combinedChart = [
    ...(data?.history || []).map((h) => ({
      month: h.month,
      revenue: Math.round(h.totalRevenueLakhs),
      units: h.totalUnits,
      reach: h.igReach,
      kind: "actual" as const,
    })),
    ...forecastList.map((f) => ({
      month: f.month,
      revenue: f.predictedRevenueLakhs,
      units: f.predictedUnits,
      reach: f.assumedIgReach,
      kind: "forecast" as const,
    })),
  ];

  const maxChartRev = Math.max(100, ...combinedChart.map((c) => c.revenue));
  const yCeiling = Math.ceil(maxChartRev / 200) * 200 || 1000;
  const chartW = Math.max(640, combinedChart.length * 56 + 68);
  const chartH = 250;
  const padL = 52;
  const padR = 20;
  const padT = 32;
  const padB = 34;
  const innerH = chartH - padT - padB;
  const innerW = chartW - padL - padR;
  const colStep = combinedChart.length > 0 ? innerW / combinedChart.length : innerW;

  const points = combinedChart.map((pt, idx) => ({
    ...pt,
    x: padL + colStep * idx + colStep / 2,
    y: padT + innerH - (pt.revenue / yCeiling) * innerH,
  }));

  const linePath =
    points.length > 0
      ? points.map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x} ${pt.y}`).join(" ")
      : "";
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x} ${padT + innerH} L ${points[0].x} ${
          padT + innerH
        } Z`
      : "";

  const historyLen = data?.history.length || 0;
  const activeHoverIdx = hoveredBarIdx ?? (points.length > 0 ? points.length - 1 : null);

  return (
    <div className="space-y-6">
      {/* Header + 3/6/9 Months Toggle */}
      <div className="card-modern p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="pill-indigo">Sample &amp; Historical Sales Forecast Model</span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
            Flats, Plots &amp; IG Reach Prediction
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Predicts future Flat &amp; Plot unit bookings, revenue, and expected Instagram reach over{" "}
            <strong className="text-slate-700">3, 6, or 9 months</strong> using your logged
            historical sample sales data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onNavigate && (
            <button
              onClick={() => onNavigate("ig_live")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
            >
              Live IG Tracking <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          <div className="inline-flex rounded-xl border border-[#d6d3cb] bg-[#faf9f6] p-1 text-xs font-semibold">
            {([3, 6, 9] as const).map((hVal) => (
              <button
                key={hVal}
                onClick={() => setHorizon(hVal)}
                className={`rounded-lg px-3.5 py-2 transition cursor-pointer ${
                  horizon === hVal
                    ? "bg-[#1f2022] text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {hVal} Months
              </button>
            ))}
          </div>
        </div>
      </div>

      {data && !data.hasEnoughData && (
        <div className="card-modern border-amber-200 bg-amber-50 p-5 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900">
            <p className="font-bold">More Historical Months Needed</p>
            <p className="text-xs mt-1">{data.dataWarning}</p>
          </div>
        </div>
      )}

      {data && data.hasEnoughData && (
        <>
          {/* Next 3/6/9 Months Prediction KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card-modern p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Predicted Flats ({horizon}M)
              </p>
              <p className="mt-2 text-3xl font-extrabold text-zinc-900">{totalPredFlats}</p>
              <p className="mt-1 text-xs font-semibold text-[#5c4f24]">
                Flat momentum:{" "}
                {data.flatGrowthPct !== null
                  ? `${data.flatGrowthPct >= 0 ? "+" : ""}${data.flatGrowthPct}%`
                  : "Steady"}
              </p>
            </div>

            <div className="card-modern p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Predicted NA Plots ({horizon}M)
              </p>
              <p className="mt-2 text-3xl font-extrabold text-[#1f6e43]">{totalPredPlots}</p>
              <p className="mt-1 text-xs text-zinc-500">
                Plot momentum:{" "}
                {data.plotGrowthPct !== null
                  ? `${data.plotGrowthPct >= 0 ? "+" : ""}${data.plotGrowthPct}%`
                  : "Steady"}
              </p>
            </div>

            <div className="card-modern p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Projected Sales ({horizon}M)
              </p>
              <p className="mt-2 text-3xl font-extrabold text-zinc-900">
                ₹{totalPredRevenue}L
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {totalPredUnits} total units forecasted
              </p>
            </div>

            <div className="card-modern p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Expected IG Reach ({horizon}M)
              </p>
              <p className="mt-2 text-3xl font-extrabold text-zinc-900">
                {(totalProjectedIgReach / 1000).toFixed(1)}K
              </p>
              <p className="mt-1 text-xs text-[#1f6e43] font-semibold">
                {data.unitsPer10kReach !== null
                  ? `~${data.unitsPer10kReach} sales / 10K reach`
                  : "Regression impact"}
              </p>
            </div>
          </div>

          {/* Interactive Reach Simulator */}
          <div className="card-modern p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-zinc-900 inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#1f6e43]" />
                  Instagram Reach &amp; Booking Simulator ({horizon}-Month Horizon)
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Adjust target monthly Instagram reach to preview predicted Flat &amp; Plot units
                </p>
              </div>
              <button
                onClick={() => setPlannedReach(data.lastMonthReach || null)}
                className="rounded-xl border border-[#d6d3cb] bg-[#faf9f6] px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 transition cursor-pointer"
              >
                Reset Baseline
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-center">
              <div className="md:col-span-7 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-zinc-500">Target Monthly IG Reach</span>
                  <span className="text-base font-extrabold text-[#1f6e43]">
                    {(effectiveReach / 1000).toFixed(1)}K / month
                  </span>
                </div>
                <input
                  type="range"
                  min={sliderMin}
                  max={sliderMax}
                  step={2500}
                  value={Math.min(sliderMax, Math.max(sliderMin, effectiveReach))}
                  onChange={(e) => setPlannedReach(Number(e.target.value))}
                  className="w-full accent-[#1f6e43] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>{(sliderMin / 1000).toFixed(0)}K</span>
                  <span>Hist. Avg {(baseReach / 1000).toFixed(1)}K</span>
                  <span>{(sliderMax / 1000).toFixed(0)}K</span>
                </div>
              </div>

              <div className="md:col-span-5 grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-2xl border border-[#e6e3dc] bg-[#faf9f6] p-3">
                  <p className="text-[10px] font-semibold uppercase text-zinc-400">Reach→Enq</p>
                  <p className="mt-1 text-base font-extrabold text-zinc-900">
                    {data.reachToEnquiryPct ?? 0}%
                  </p>
                </div>
                <div className="rounded-2xl border border-[#e6e3dc] bg-[#faf9f6] p-3">
                  <p className="text-[10px] font-semibold uppercase text-zinc-400">Enq→Visit</p>
                  <p className="mt-1 text-base font-extrabold text-[#5c4f24]">
                    {data.enquiryToVisitPct ?? 0}%
                  </p>
                </div>
                <div className="rounded-2xl border border-[#e6e3dc] bg-[#faf9f6] p-3">
                  <p className="text-[10px] font-semibold uppercase text-zinc-400">Visit→Sale</p>
                  <p className="mt-1 text-base font-extrabold text-[#1f6e43]">
                    {data.visitToBookingPct ?? 0}%
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e6e3dc] bg-[#faf9f6] p-3.5 text-xs text-zinc-600 flex items-start gap-2">
              <Info className="h-4 w-4 text-[#1f6e43] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>{data.modelBasis}</p>
                <p className="font-semibold text-emerald-700">{data.recommendedMix}</p>
              </div>
            </div>
          </div>

          {/* Trajectory Line Chart */}
          <div className="card-modern p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-zinc-900 inline-flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[#1f6e43]" />
                  {horizon}-Month Sales &amp; Reach Trajectory
                </h2>
                <p className="text-xs text-zinc-500">
                  Sample historical actuals vs {horizon}-month statistical projection
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-zinc-600 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1f2022]" /> Historical Sample
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1f6e43]" /> Forecasted ({horizon}M)
                </span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto pb-1">
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[600px] h-[250px]">
                <defs>
                  <linearGradient id="archAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1f6e43" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#1f6e43" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padT + innerH * (1 - t);
                  const val = Math.round(yCeiling * t);
                  return (
                    <g key={t}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeDasharray={t === 0 ? undefined : "4 4"}
                      />
                      <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                        ₹{val}L
                      </text>
                    </g>
                  );
                })}

                {areaPath && <path d={areaPath} fill="url(#archAreaGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#1f2022"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {historyLen > 0 && historyLen < combinedChart.length && (
                  <line
                    x1={padL + colStep * historyLen}
                    y1={padT - 8}
                    x2={padL + colStep * historyLen}
                    y2={padT + innerH}
                    stroke="#1f6e43"
                    strokeDasharray="5 4"
                    strokeWidth="1.5"
                  />
                )}

                {points.map((pt, idx) => {
                  const isActive = activeHoverIdx === idx;
                  return (
                    <g
                      key={`${pt.kind}-${pt.month}`}
                      onMouseEnter={() => setHoveredBarIdx(idx)}
                      onMouseLeave={() => setHoveredBarIdx(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 6.5 : 4.5}
                        fill="#ffffff"
                        stroke={pt.kind === "forecast" ? "#1f6e43" : "#1f2022"}
                        strokeWidth="2.5"
                      />
                      {isActive && (
                        <g>
                          <rect
                            x={Math.min(chartW - 104, Math.max(padL, pt.x - 48))}
                            y={Math.max(4, pt.y - 30)}
                            width="96"
                            height="22"
                            rx="8"
                            fill="#0f172a"
                          />
                          <text
                            x={Math.min(chartW - 56, Math.max(padL + 48, pt.x))}
                            y={Math.max(18, pt.y - 16)}
                            textAnchor="middle"
                            fontSize="10"
                            fontWeight="700"
                            fill="#ffffff"
                          >
                            ₹{pt.revenue}L • {pt.units}u
                          </text>
                        </g>
                      )}
                      <text
                        x={pt.x}
                        y={chartH - 10}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={isActive ? "700" : "500"}
                        fill={isActive ? "#0f172a" : "#64748b"}
                      >
                        {pt.month.slice(2)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Monthly Forecast Breakdown */}
          <div className="card-modern p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900">
              Month-by-Month {horizon}-Month Projection (Flats, Plots &amp; IG Reach)
            </h2>
            <div className="mt-4 space-y-3.5">
              {forecastList.map((f) => {
                const widthPct = Math.min(
                  100,
                  Math.round((f.predictedRevenueLakhs / maxChartRev) * 100)
                );
                return (
                  <div key={f.month} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between text-sm gap-2">
                      <span className="font-bold text-slate-900">{f.month}</span>
                      <span className="text-xs text-slate-500">
                        Projected IG Reach:{" "}
                        <strong className="text-slate-700">
                          {(f.assumedIgReach / 1000).toFixed(1)}K
                        </strong>{" "}
                        • <strong className="text-zinc-900">{f.predictedFlats} Flats</strong> +{" "}
                        <strong className="text-[#1f6e43]">{f.predictedPlots} Plots</strong> (
                        {f.predictedUnits} units)
                      </span>
                      <span className="font-bold text-zinc-900">
                        ₹{f.predictedRevenueLakhs}L{" "}
                        <span className="text-xs font-normal text-zinc-400">
                          (₹{f.lowRevenueLakhs}L–₹{f.highRevenueLakhs}L)
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#1f2022] to-[#1f6e43] transition-all"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Historical Sample Table */}
      {data && data.history.length > 0 && (
        <div className="card-modern overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900 inline-flex items-center gap-2">
              <Database className="h-4 w-4 text-[#1f6e43]" />
              Historical Sample Data Used ({data.monthsCount} Months / {data.recordsCount} Entries)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#faf9f6] text-[11px] uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-2.5">Month</th>
                  <th className="px-4 py-2.5">Flats</th>
                  <th className="px-4 py-2.5">Plots</th>
                  <th className="px-4 py-2.5">Total Units</th>
                  <th className="px-4 py-2.5">Enquiries</th>
                  <th className="px-4 py-2.5">Site Visits</th>
                  <th className="px-4 py-2.5">Sample IG Reach</th>
                  <th className="px-4 py-2.5">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data.history.map((h) => (
                  <tr key={h.month} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-2.5 font-semibold text-zinc-900">{h.month}</td>
                    <td className="px-4 py-2.5 text-zinc-600">{h.flatUnits}</td>
                    <td className="px-4 py-2.5 text-zinc-600">{h.plotUnits}</td>
                    <td className="px-4 py-2.5 font-semibold text-zinc-900">{h.totalUnits}</td>
                    <td className="px-4 py-2.5 text-zinc-600">{h.enquiries}</td>
                    <td className="px-4 py-2.5 text-zinc-600">{h.siteVisits}</td>
                    <td className="px-4 py-2.5 font-medium text-[#1f6e43]">
                      {h.igReach.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-zinc-900">
                      ₹{Math.round(h.totalRevenueLakhs)}L
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
