"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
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

  async function handleAddSale(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Sales & Instagram Reach Analysis</h1>
          <p className="text-sm text-slate-500">
            Track Flats vs Plots revenue, Instagram post reach, and site-visit conversions.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Log Sale & IG Reach
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleAddSale}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-emerald-200 bg-white p-5 sm:grid-cols-4"
        >
          <div>
            <label className="text-xs font-semibold text-slate-600">Month (YYYY-MM)</label>
            <input
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Category</label>
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value as "flat" | "plot")}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="flat">Flat</option>
              <option value="plot">Plot</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Society / Project Name</label>
            <input
              value={propertyTitle}
              onChange={(e) => setPropertyTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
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
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Revenue (₹ Lakhs)</label>
            <input
              type="number"
              min={1}
              value={revenueLakhs}
              onChange={(e) => setRevenueLakhs(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Instagram Reach</label>
            <input
              type="number"
              min={0}
              value={igReach}
              onChange={(e) => setIgReach(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Channel</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option>Instagram Reels</option>
              <option>Instagram Carousel</option>
              <option>Meta Lead Ads</option>
              <option>WhatsApp Broadcast</option>
              <option>Referral & Walk-in</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Enquiries</label>
            <input
              type="number"
              min={1}
              value={enquiries}
              onChange={(e) => setEnquiries(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Site Visits</label>
            <input
              type="number"
              min={1}
              value={siteVisits}
              onChange={(e) => setSiteVisits(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex items-end justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Record"}
            </button>
          </div>
        </form>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-100 bg-white p-4">
          <p className="text-xs text-slate-500">Total Units Sold</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{kpis?.totalUnits ?? 0}</p>
          <p className="mt-1 text-xs text-emerald-700">
            {kpis?.flatUnits ?? 0} Flats • {kpis?.plotUnits ?? 0} Plots
          </p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-white p-4">
          <p className="text-xs text-slate-500">Flats Revenue</p>
          <p className="mt-1 text-2xl font-bold text-teal-700">₹{kpis?.flatRevenueLakhs ?? 0}L</p>
          <p className="mt-1 text-xs text-slate-500">Higher ticket residential</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-white p-4">
          <p className="text-xs text-slate-500">Plots Revenue</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">₹{kpis?.plotRevenueLakhs ?? 0}L</p>
          <p className="mt-1 text-xs text-slate-500">Weekend site-visit growth</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-white p-4">
          <p className="text-xs text-slate-500">Total IG Reach</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {((kpis?.totalIgReach ?? 0) / 1000).toFixed(1)}K
          </p>
          <p className="mt-1 text-xs text-slate-500">{kpis?.conversionPct ?? 0}% visit conv.</p>
        </div>
      </div>

      {/* Monthly Flats vs Plots Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Monthly Revenue (Flats vs Plots)</h2>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" /> Flats
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> Plots
              </span>
            </div>
          </div>

          <div className="mt-6 flex items-end gap-3 h-52 border-b border-slate-200 pb-2">
            {monthly.map((m) => {
              const flatPct = Math.round((m.flatRevenueLakhs / maxRev) * 100);
              const plotPct = Math.round((m.plotRevenueLakhs / maxRev) * 100);
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[11px] font-medium text-slate-600">₹{Math.round(m.totalRevenueLakhs)}L</span>
                  <div className="w-full max-w-[44px] flex flex-col-reverse gap-0.5 h-36 justify-start">
                    <div
                      style={{ height: `${Math.max(4, flatPct)}%` }}
                      className="w-full rounded-t bg-teal-600 transition-all"
                      title={`Flats: ₹${m.flatRevenueLakhs}L (${m.flatUnits} units)`}
                    />
                    <div
                      style={{ height: `${Math.max(4, plotPct)}%` }}
                      className="w-full rounded-t bg-emerald-400 transition-all"
                      title={`Plots: ₹${m.plotRevenueLakhs}L (${m.plotUnits} units)`}
                    />
                  </div>
                  <span className="text-[11px] text-slate-500">{m.month.slice(2)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Channel Breakdown */}
        <div className="rounded-2xl border border-emerald-100 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Channel & Reach ROI</h2>
          <div className="mt-4 space-y-3">
            {channels.map((ch) => (
              <div key={ch.channel} className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
                <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                  <span>{ch.channel}</span>
                  <span className="text-emerald-700">₹{Math.round(ch.revenueLakhs)}L</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {ch.units} units • {ch.enquiries} enquiries • {(ch.igReach / 1000).toFixed(1)}K IG reach
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Records Table */}
      <div className="rounded-2xl border border-emerald-100 bg-white overflow-hidden">
        <div className="border-b border-emerald-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Recent Bookings & Reach Log</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-emerald-50/60 text-xs uppercase text-slate-500">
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
            <tbody className="divide-y divide-slate-100">
              {records.slice(0, 12).map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 text-slate-600">{r.month}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        r.property_type === "flat"
                          ? "bg-teal-50 text-teal-700"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {r.property_type === "flat" ? "Flat" : "Plot"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-800">{r.property_title}</td>
                  <td className="px-4 py-2.5 text-slate-600">{r.units_sold}</td>
                  <td className="px-4 py-2.5 text-emerald-700 font-medium">
                    {(r.ig_reach || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-900">₹{r.revenue_lakhs}L</td>
                  <td className="px-4 py-2.5 text-slate-500">{r.channel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
