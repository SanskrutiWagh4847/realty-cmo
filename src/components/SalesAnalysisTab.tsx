"use client";

import { useState } from "react";
import { BarChart3, Info, Plus, TrendingUp, Users } from "lucide-react";
import type { MonthlyAgg, PropertyItem, SaleItem } from "@/types/cmo";

interface SalesAnalysisProps {
  monthly: MonthlyAgg[];
  records: SaleItem[];
  channels: Array<{
    channel: string;
    units: number;
    revenueLakhs: number;
    enquiries: number;
    igReach: number;
  }>;
  kpis: {
    totalRevenueLakhs: number;
    totalUnits: number;
    flatUnits: number;
    plotUnits: number;
    flatRevenueLakhs: number;
    plotRevenueLakhs: number;
    totalEnquiries: number;
    totalSiteVisits: number;
    totalIgReach: number;
    conversionPct: number;
    topChannel: string;
  } | null;
  properties: PropertyItem[];
  onRefresh: () => void;
}

export function SalesAnalysisTab({
  monthly,
  records,
  channels,
  kpis,
  properties,
  onRefresh,
}: SalesAnalysisProps) {
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const [month, setMonth] = useState("2026-12");
  const [propertyType, setPropertyType] = useState<"flat" | "plot">("flat");
  const [propertyTitle, setPropertyTitle] = useState(
    properties[0]?.title || "Skyline Crest 2 BHK Residences"
  );
  const [unitsSold, setUnitsSold] = useState("4");
  const [enquiries, setEnquiries] = useState("60");
  const [siteVisits, setSiteVisits] = useState("20");
  const [revenueLakhs, setRevenueLakhs] = useState("312");
  const [igReach, setIgReach] = useState("42000");
  const [channel, setChannel] = useState("Instagram Reels");

  const maxRev = Math.max(100, ...monthly.map((m) => m.totalRevenueLakhs));
  const yCeiling = Math.ceil(maxRev / 200) * 200 || 1000;
  const maxChannelRev = Math.max(1, ...channels.map((c) => c.revenueLakhs));

  async function handleAddSale(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/sales", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({
          month,
          property_type: propertyType,
          property_title: propertyTitle,
          units_sold: Number(unitsSold),
          enquiries: Number(enquiries),
          site_visits: Number(siteVisits),
          revenue_lakhs: Number(revenueLakhs),
          ig_reach: Number(igReach),
          channel,
        }),
      });
      setShowForm(false);
      onRefresh();
    } finally {
      setSaving(false);
    }
  }

  const chartW = Math.max(520, monthly.length * 76 + 64);
  const chartH = 248;
  const padL = 52;
  const padR = 20;
  const padT = 28;
  const padB = 34;
  const innerH = chartH - padT - padB;
  const innerW = chartW - padL - padR;
  const colStep = monthly.length > 0 ? innerW / monthly.length : innerW;
  const barW = Math.min(34, Math.max(18, colStep * 0.46));
  const hoveredMonth = hoveredIdx !== null ? monthly[hoveredIdx] : null;

  const curvePoints = monthly.map((m, idx) => ({
    x: padL + colStep * idx + colStep / 2,
    y: padT + innerH - (m.totalRevenueLakhs / yCeiling) * innerH,
  }));
  const curvePath =
    curvePoints.length > 1
      ? curvePoints.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ")
      : "";

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Sales &amp; Instagram Reach
          </h1>
          <p className="text-sm text-slate-500">
            Monthly Flats vs Plots revenue and reach from your logged sales records.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-[#1f2022] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#313336] transition cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Log New Sale
        </button>
      </div>

      {/* Data Source Clarity Banner */}
      <div className="rounded-2xl border border-[#dfd9c8] bg-[#faf9f6] px-4 py-3 flex items-start gap-2.5 text-xs text-zinc-700">
        <Info className="h-4 w-4 text-[#1f6e43] shrink-0 mt-0.5" />
        <span>
          <strong>Data Basis:</strong> The metrics below ({kpis?.totalUnits ?? 0} units sold, ₹
          {(kpis?.flatRevenueLakhs ?? 0) + (kpis?.plotRevenueLakhs ?? 0)}L revenue,{" "}
          {((kpis?.totalIgReach ?? 0) / 1000).toFixed(1)}K reach) come from your{" "}
          <strong>{records.length} logged rows</strong> in <em>Recent Bookings &amp; Reach Log</em>{" "}
          ({monthly[0]?.month || "—"} to {monthly[monthly.length - 1]?.month || "—"}). Live
          Instagram metrics are tracked separately in <strong>Live Instagram</strong>.
        </span>
      </div>

      {showForm && (
        <form
          onSubmit={handleAddSale}
          className="card-modern grid grid-cols-1 gap-3.5 p-5 sm:grid-cols-4 border-[#d6d3cb]"
        >
          <div>
            <label className="text-xs font-semibold text-slate-600">Month (YYYY-MM)</label>
            <input
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Type</label>
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value as "flat" | "plot")}
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
            >
              <option value="flat">Flat</option>
              <option value="plot">Plot</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Project Name</label>
            <input
              value={propertyTitle}
              onChange={(e) => setPropertyTitle(e.target.value)}
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Units Sold</label>
            <input
              type="number"
              min={1}
              value={unitsSold}
              onChange={(e) => setUnitsSold(e.target.value)}
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Revenue (₹ Lakhs)</label>
            <input
              type="number"
              min={1}
              value={revenueLakhs}
              onChange={(e) => setRevenueLakhs(e.target.value)}
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Instagram Reach</label>
            <input
              type="number"
              min={0}
              value={igReach}
              onChange={(e) => setIgReach(e.target.value)}
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Channel</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
            >
              <option>Instagram Reels</option>
              <option>Instagram Carousel</option>
              <option>Meta Lead Ads</option>
              <option>Direct Instagram Inquiry</option>
              <option>Referral &amp; Walk-in</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Enquiries</label>
            <input
              type="number"
              min={1}
              value={enquiries}
              onChange={(e) => setEnquiries(e.target.value)}
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Site Visits</label>
            <input
              type="number"
              min={1}
              value={siteVisits}
              onChange={(e) => setSiteVisits(e.target.value)}
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex items-end justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#1f6e43] px-4 py-2 text-sm font-semibold text-white hover:bg-[#195936] cursor-pointer"
            >
              {saving ? "Saving..." : "Save Sale"}
            </button>
          </div>
        </form>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-modern p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Units Sold
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-zinc-900">{kpis?.totalUnits ?? 0}</p>
          <p className="mt-1 text-xs font-semibold text-[#5c4f24]">
            {kpis?.flatUnits ?? 0} Flats • {kpis?.plotUnits ?? 0} Plots
          </p>
        </div>

        <div className="card-modern p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Flats Revenue
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-zinc-900">
            ₹{kpis?.flatRevenueLakhs ?? 0}L
          </p>
          <p className="mt-1 text-xs text-zinc-500">Residential apartments</p>
        </div>

        <div className="card-modern p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Plots Revenue
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#1f6e43]">
            ₹{kpis?.plotRevenueLakhs ?? 0}L
          </p>
          <p className="mt-1 text-xs text-zinc-500">Residential &amp; NA plots</p>
        </div>

        <div className="card-modern p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Logged IG Reach
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-zinc-900">
            {((kpis?.totalIgReach ?? 0) / 1000).toFixed(1)}K
          </p>
          <p className="mt-1 text-xs text-zinc-500 inline-flex items-center gap-1">
            <Users className="h-3 w-3 text-[#1f6e43]" /> {kpis?.conversionPct ?? 0}% visit conv.
          </p>
        </div>
      </div>

      {/* Indigo & Mint SVG Chart + Channel ROI */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="card-modern p-5 sm:p-6 lg:col-span-7 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-zinc-900 inline-flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#1f6e43]" />
                Monthly Revenue (Flats vs Plots)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {hoveredMonth
                  ? `${hoveredMonth.month}: ₹${Math.round(hoveredMonth.totalRevenueLakhs)}L (${hoveredMonth.flatUnits} Flats, ${hoveredMonth.plotUnits} Plots, ${(hoveredMonth.igReach / 1000).toFixed(1)}K reach)`
                  : "Hover any bar to inspect monthly Flats, Plots & Reach"}
              </p>
            </div>
            <div className="flex items-center gap-3.5 text-xs font-semibold text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1f2022]" /> Flats
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1f6e43]" /> Plots
              </span>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            {monthly.length === 0 ? (
              <p className="py-16 text-center text-sm text-slate-400">
                No sales records logged yet.
              </p>
            ) : (
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[460px] h-64 select-none">
                <defs>
                  <linearGradient id="indigoFlatGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#323438" />
                    <stop offset="100%" stopColor="#18191b" />
                  </linearGradient>
                  <linearGradient id="mintPlotGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2e8b57" />
                    <stop offset="100%" stopColor="#1f6e43" />
                  </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padT + innerH * (1 - t);
                  const labelVal = Math.round(yCeiling * t);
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
                        ₹{labelVal}L
                      </text>
                    </g>
                  );
                })}

                {monthly.map((m, idx) => {
                  const cx = padL + colStep * idx + colStep / 2;
                  const flatH = Math.max(0, (m.flatRevenueLakhs / yCeiling) * innerH);
                  const plotH = Math.max(0, (m.plotRevenueLakhs / yCeiling) * innerH);
                  const baseY = padT + innerH;
                  const flatY = baseY - flatH;
                  const plotY = flatY - plotH - (plotH > 0 && flatH > 0 ? 2 : 0);
                  const isHover = hoveredIdx === idx;

                  return (
                    <g
                      key={m.month}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      {isHover && (
                        <rect
                          x={cx - barW * 0.85}
                          y={padT - 6}
                          width={barW * 1.7}
                          height={innerH + 12}
                          rx="10"
                          fill="rgba(31, 110, 67, 0.08)"
                        />
                      )}
                      {flatH > 0 && (
                        <rect
                          x={cx - barW / 2}
                          y={flatY}
                          width={barW}
                          height={flatH}
                          rx="6"
                          fill="url(#indigoFlatGrad)"
                        />
                      )}
                      {plotH > 0 && (
                        <rect
                          x={cx - barW / 2}
                          y={plotY}
                          width={barW}
                          height={plotH}
                          rx="6"
                          fill="url(#mintPlotGrad)"
                        />
                      )}
                      <text
                        x={cx}
                        y={Math.max(14, plotY - 8)}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill={isHover ? "#1f6e43" : "#3f3f46"}
                      >
                        ₹{Math.round(m.totalRevenueLakhs)}L
                      </text>
                      <text
                        x={cx}
                        y={chartH - 10}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={isHover ? "700" : "500"}
                        fill={isHover ? "#0f172a" : "#64748b"}
                      >
                        {m.month.slice(2)}
                      </text>
                    </g>
                  );
                })}

                {curvePath && (
                  <path
                    d={curvePath}
                    fill="none"
                    stroke="#8c7838"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                  />
                )}
              </svg>
            )}
          </div>
        </div>

        {/* Channel ROI */}
        <div className="card-modern p-5 sm:p-6 lg:col-span-5 min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Channel Performance
            </h2>
            <span className="text-xs text-slate-400">Logged Sales</span>
          </div>
          <div className="mt-4 space-y-3">
            {channels.map((ch) => {
              const barPct = Math.max(8, Math.round((ch.revenueLakhs / maxChannelRev) * 100));
              return (
                <div
                  key={ch.channel}
                  className="rounded-2xl border border-[#e6e3dc] bg-[#faf9f6] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-sm font-bold text-zinc-900">
                    <span className="truncate">{ch.channel}</span>
                    <span className="text-[#1f6e43] shrink-0">
                      ₹{Math.round(ch.revenueLakhs)}L
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-200 overflow-hidden">
                    <div
                      style={{ width: `${barPct}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#1f2022] to-[#1f6e43]"
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    {ch.units} units sold • {ch.enquiries} enquiries •{" "}
                    {(ch.igReach / 1000).toFixed(1)}K reach
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Logged Records Table */}
      <div className="card-modern overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Recent Bookings &amp; Reach Log</h2>
          <span className="text-xs text-slate-400">{records.length} entries</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#faf9f6] text-[11px] font-bold uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-2.5">Month</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Project</th>
                <th className="px-4 py-2.5">Units</th>
                <th className="px-4 py-2.5">IG Reach</th>
                <th className="px-4 py-2.5">Revenue</th>
                <th className="px-4 py-2.5">Channel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {records.slice(0, 14).map((r) => (
                <tr key={r.id} className="hover:bg-[#faf9f6] transition">
                  <td className="px-4 py-2.5 text-zinc-600">{r.month}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        r.property_type === "flat"
                          ? "bg-[#f3f1ea] text-[#5c4f24]"
                          : "bg-[#edf7f1] text-[#1f6e43]"
                      }`}
                    >
                      {r.property_type === "flat" ? "Flat" : "Plot"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-zinc-900">{r.property_title}</td>
                  <td className="px-4 py-2.5 text-zinc-600">{r.units_sold}</td>
                  <td className="px-4 py-2.5 text-[#1f6e43] font-semibold">
                    {(r.ig_reach || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-bold text-zinc-900">₹{r.revenue_lakhs}L</td>
                  <td className="px-4 py-2.5 text-zinc-500">{r.channel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
