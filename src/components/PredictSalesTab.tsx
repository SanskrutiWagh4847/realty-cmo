"use client";

import { useEffect, useState } from "react";
import { Info, Sparkles, TrendingUp } from "lucide-react";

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

export function PredictSalesTab() {
  const [horizon, setHorizon] = useState<3 | 6>(3);
  const [plannedReach, setPlannedReach] = useState<number>(130000);
  const [data, setData] = useState<PredictResponse | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/predict?horizon=${horizon}&reach=${plannedReach}`)
      .then((r) => r.json())
      .then((d: PredictResponse) => {
        if (active) setData(d);
      });
    return () => {
      active = false;
    };
  }, [horizon, plannedReach]);

  const maxRev = Math.max(200, ...(data?.forecast.map((f) => f.highRevenueLakhs) || [500]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Predict Future Sales (Sales + Instagram Reach Model)
          </h1>
          <p className="text-sm text-slate-500">
            Forecasts upcoming Flat & Plot bookings using historical sales velocity and Instagram Post/Reel Reach.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-emerald-200 bg-white p-1">
          <button
            onClick={() => setHorizon(3)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              horizon === 3 ? "bg-emerald-500 text-white" : "text-slate-600"
            }`}
          >
            Next 3 Months
          </button>
          <button
            onClick={() => setHorizon(6)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              horizon === 6 ? "bg-emerald-500 text-white" : "text-slate-600"
            }`}
          >
            Next 6 Months
          </button>
        </div>
      </div>

      {/* Transparent Model Basis Banner */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
          <Info className="h-4 w-4 text-emerald-600" />
          On What Basis Prediction Happens
        </div>
        <p className="text-sm text-emerald-950">{data?.modelBasis || "Calculating regression fit..."}</p>
        <div className="flex flex-wrap gap-4 pt-1 text-xs font-medium text-emerald-800">
          <span>IG Reach ↔ Sales Correlation (r): <strong>{data?.reachCorrelationR ?? 0}</strong></span>
          <span>Impact: <strong>+{data?.unitsPer10kReach ?? 0} units</strong> per 10K IG Reach</span>
          <span>Funnel: <strong>{data?.reachToEnquiryPct ?? 0}%</strong> Reach→Enquiry • <strong>{data?.enquiryToVisitPct ?? 0}%</strong> Enquiry→Visit • <strong>{data?.visitToBookingPct ?? 0}%</strong> Visit→Booking</span>
        </div>
      </div>

      {/* Planned Instagram Reach Simulator */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Target Monthly Instagram Post & Reel Reach:{" "}
              <span className="text-emerald-700">{plannedReach.toLocaleString()}</span>
            </p>
            <p className="text-xs text-slate-500">
              Historical monthly average: {(data?.avgMonthlyReach ?? 0).toLocaleString()} reach. Slide to simulate scaling your Reels & Posts.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            {(plannedReach / 1000).toFixed(0)}K / mo
          </span>
        </div>
        <input
          type="range"
          min={30000}
          max={250000}
          step={10000}
          value={plannedReach}
          onChange={(e) => setPlannedReach(Number(e.target.value))}
          className="mt-3 w-full accent-emerald-600 cursor-pointer"
        />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-100 bg-white p-5">
          <p className="text-xs text-slate-500">Projected Next Quarter Revenue</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            ₹{data?.nextQuarterRevenueLakhs ?? 0}L
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            Estimated {data?.nextQuarterUnits ?? 0} total bookings
          </p>
        </div>

        <div className="rounded-xl border border-emerald-100 bg-white p-5">
          <p className="text-xs text-slate-500">Flats vs Plots Momentum</p>
          <p className="mt-1 text-lg font-bold text-slate-900">
            Flats +{data?.flatGrowthPct ?? 0}% • Plots +{data?.plotGrowthPct ?? 0}%
          </p>
          <p className="mt-1 text-xs text-emerald-600 inline-flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5" /> Multi-variable regression
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5">
          <p className="text-xs font-semibold text-emerald-800 inline-flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5" /> CMO Recommendation
          </p>
          <p className="mt-1.5 text-sm font-medium text-slate-800">
            {data?.recommendedMix || "Analyzing inventory mix..."}
          </p>
        </div>
      </div>

      {/* Forecast Table + Bars */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Monthly Sales & Reach Forecast</h2>
        <div className="mt-4 space-y-3.5">
          {data?.forecast.map((f) => {
            const widthPct = Math.min(100, Math.round((f.predictedRevenueLakhs / maxRev) * 100));
            return (
              <div key={f.month} className="space-y-1">
                <div className="flex flex-wrap items-center justify-between text-sm gap-2">
                  <span className="font-semibold text-slate-900">{f.month}</span>
                  <span className="text-xs text-slate-500">
                    Assumed IG Reach: <strong>{(f.assumedIgReach / 1000).toFixed(1)}K</strong> •{" "}
                    {f.predictedFlats} Flats + {f.predictedPlots} Plots ({f.predictedUnits} units)
                  </span>
                  <span className="font-bold text-emerald-700">
                    ₹{f.predictedRevenueLakhs}L{" "}
                    <span className="text-xs font-normal text-slate-400">
                      (₹{f.lowRevenueLakhs}L–₹{f.highRevenueLakhs}L)
                    </span>
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-emerald-50 overflow-hidden">
                  <div
                    style={{ width: `${widthPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-600 transition-all"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
