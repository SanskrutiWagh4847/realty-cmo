"use client";

import {
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Clock,
  MessageSquare,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { CampaignItem, DocumentItem, PropertyItem, SettingsData, TabId } from "@/types/cmo";

interface OverviewProps {
  onNavigate: (tab: TabId) => void;
  properties: PropertyItem[];
  campaigns: CampaignItem[];
  documents: DocumentItem[];
  salesKpis: {
    totalRevenueLakhs: number;
    totalUnits: number;
    flatUnits: number;
    plotUnits: number;
    totalIgReach: number;
    conversionPct: number;
    topChannel: string;
  } | null;
  settingsData: SettingsData | null;
}

export function OverviewTab({
  onNavigate,
  properties,
  campaigns,
  documents,
  salesKpis,
  settingsData,
}: OverviewProps) {
  const pendingCount = campaigns.filter((c) => c.status === "pending_approval").length;
  const publishedCount = campaigns.filter((c) => c.status === "published").length;
  const safeDocs = documents.filter((d) => d.scan_status === "safe").length;
  const blockedDocs = documents.filter((d) => d.scan_status === "blocked").length;

  return (
    <div className="space-y-6">
      {/* Architectural Slate & Emerald Hero Showcase */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white shadow-lg border border-slate-800">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="p-6 md:p-8 lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-xs font-semibold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                AI Chief Marketing Officer • Flats & Plots
              </span>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                {settingsData?.settings.business_name || "Horizon Flats & Plots"}
              </h1>
              <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                Generate custom Society Posts & MP4 Reels, approve in queue, auto-upload to Instagram, track sales & IG reach forecasts, and consult your secure AI CMO.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate("studio")}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-sm hover:bg-emerald-400 transition cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                Create Custom Post / Reel
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onNavigate("setup")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition cursor-pointer"
              >
                Manage Keys & Properties
              </button>
            </div>
          </div>

          {/* 3-Photo Real Estate Gallery */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-2 p-3 bg-slate-950/60 min-h-[230px]">
            <div className="relative overflow-hidden rounded-2xl row-span-2">
              <img
                src="/images/flat-modern.jpg"
                alt="Modern Flats Exterior"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
              <span className="absolute bottom-2.5 left-2.5 rounded-lg bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 border border-white/10">
                Modern Flats
              </span>
            </div>
            <div className="relative overflow-hidden rounded-2xl">
              <img
                src="/images/flat-interior.jpg"
                alt="Luxury Interior"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
              <span className="absolute bottom-2 left-2 rounded-md bg-slate-950/80 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                Interiors
              </span>
            </div>
            <div className="relative overflow-hidden rounded-2xl">
              <img
                src="/images/plot-modern.jpg"
                alt="Residential Plots"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
              <span className="absolute bottom-2 left-2 rounded-md bg-slate-950/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                NA Plots
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Revenue</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{salesKpis?.totalRevenueLakhs ?? 0}L
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-600">
            {salesKpis?.flatUnits ?? 0} Flats • {salesKpis?.plotUnits ?? 0} Plots sold
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Instagram Reach</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {((salesKpis?.totalIgReach ?? 0) / 1000).toFixed(1)}K
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Powers Sales Prediction model
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Approval Queue</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">{pendingCount} Pending</p>
          <p className="mt-1 text-xs text-slate-500">
            {publishedCount} auto-uploaded to IG
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Document Security</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">{safeDocs} Safe</p>
          <p className="mt-1 text-xs text-slate-500">
            {blockedDocs} malicious blocked
          </p>
        </div>
      </div>

      {/* Featured Properties Photo Strip */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Active Flats & Plots Portfolio</h2>
          <button
            onClick={() => onNavigate("setup")}
            className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
          >
            Manage Portfolio →
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {properties.slice(0, 4).map((p) => (
            <div
              key={p.id}
              onClick={() => onNavigate("studio")}
              className="group cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between transition hover:border-emerald-400 hover:shadow-sm"
            >
              <div className="relative h-36 w-full bg-slate-200 overflow-hidden">
                <img
                  src={
                    p.image_url ||
                    (p.property_type === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg")
                  }
                  alt={p.title}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute top-2.5 left-2.5 rounded-full bg-slate-950/80 backdrop-blur px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                  {p.property_type}
                </span>
              </div>
              <div className="p-3.5 space-y-1">
                <p className="text-sm font-semibold text-slate-900 line-clamp-1">{p.title}</p>
                <p className="text-xs text-slate-500 line-clamp-1">{p.location}</p>
                <p className="text-xs font-bold text-emerald-700">
                  {p.area_sqft} sq.ft • ₹{p.price_lakhs}L
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4 Core Module Shortcuts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div
          onClick={() => onNavigate("studio")}
          className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-500"
        >
          <div className="flex items-start justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
              <Camera className="h-5 w-5" />
            </div>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              Main Task
            </span>
          </div>
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Custom Content Studio (Posts & Reels)
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Enter any Society Name, price, photo & offer → review in Approval Queue → auto-upload to Instagram.
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-emerald-600">
            {pendingCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-amber-600">
                <Clock className="h-3.5 w-3.5" /> {pendingCount} waiting for approval
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Open Content Studio
              </span>
            )}
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </div>
        </div>

        <div
          onClick={() => onNavigate("predict")}
          className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-400"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <TrendingUp className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Predict Sales (Sales + IG Reach Model)
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Multivariate forecast showing how monthly sales & Instagram post reach drive future Flat & Plot bookings.
          </p>
          <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-slate-800">
            Open Forecast Simulator <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </div>
        </div>

        <div
          onClick={() => onNavigate("sales")}
          className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-400"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <BarChart3 className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-slate-900">Sales Analysis</h3>
          <p className="mt-1 text-sm text-slate-600">
            Flats vs Plots revenue, Instagram reach, visit-to-booking conversion, and channel ROI.
          </p>
          <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-slate-800">
            View Sales Report <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </div>
        </div>

        <div
          onClick={() => onNavigate("chat")}
          className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-400"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <MessageSquare className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            CMO Chatbot & Malware Scanner
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Upload project documents safely — malicious scripts & prompt injections are blocked automatically.
          </p>
          <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-slate-800">
            Ask Strategy CMO <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </div>
        </div>
      </div>
    </div>
  );
}
