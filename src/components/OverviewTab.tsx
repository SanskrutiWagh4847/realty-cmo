"use client";

import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Radio,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import type {
  CampaignItem,
  DocumentItem,
  MonthlyAgg,
  PropertyItem,
  SettingsData,
  TabId,
} from "@/types/cmo";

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
    totalSiteVisits?: number;
    conversionPct: number;
    topChannel: string;
  } | null;
  salesMonthly?: MonthlyAgg[];
  settingsData: SettingsData | null;
}

export function OverviewTab({
  onNavigate,
  properties,
  campaigns,
  documents,
  settingsData,
}: OverviewProps) {
  const bizName = settingsData?.settings.business_name || "Vivek Enterprises";
  const city = settingsData?.settings.city || "Pune";
  const igHandle = settingsData?.settings.instagram_handle || "@vivek_enterprises28";
  const audience =
    settingsData?.settings.target_audience ||
    "First-time flat buyers, IT professionals & weekend plot investors";

  const liveCount = campaigns.filter(
    (c) => c.status === "published" && c.publish_mode === "live"
  ).length;
  const pendingCount = campaigns.filter((c) => c.status === "pending_approval").length;
  const safeDocs = documents.filter((d) => d.scan_status === "safe").length;

  const flatProjectsCount = properties.filter((p) => p.property_type === "flat").length;
  const plotProjectsCount = properties.filter((p) => p.property_type === "plot").length;
  const metaLive = Boolean(settingsData?.integrations?.meta?.configured);

  return (
    <div className="min-w-0">
      {/* Full-Bleed Architectural Hero Section (With Integrated Overlaid Top Navbar) */}
      <section className="relative bg-[#0a0b0e] text-white">
        <div
          className="h-[420px] sm:h-[480px] w-full bg-cover bg-center"
          style={{ backgroundImage: "url('/images/flat-modern.jpg')" }}
        >
          <div className="h-full w-full bg-gradient-to-b from-black/75 via-black/45 to-[#0a0b0e] flex flex-col items-center justify-center px-6 text-center pt-14 pb-16">
            <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-stone-200/90">
              Choice Around {city} • Flats &amp; Villa Plots
            </p>
            <h1 className="mt-3 text-4xl sm:text-6xl font-extrabold tracking-[0.16em] uppercase text-white drop-shadow">
              {bizName}
            </h1>
            <p className="mt-3 max-w-xl text-xs sm:text-sm text-stone-200/90">
              RERA-Registered Luxury Apartments &amp; Clear-Title NA Plots
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => onNavigate("setup")}
                className="border border-white/65 bg-black/35 px-7 py-2.5 text-xs font-semibold tracking-[0.16em] uppercase text-white backdrop-blur hover:bg-white hover:text-black transition cursor-pointer"
              >
                All Projects
              </button>
            </div>
          </div>
        </div>

        {/* Overlapping Split Architectural Mission + Showcase Card */}
        <div className="relative z-10 -mt-16 mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 border border-white/10 shadow-2xl">
            <div className="md:col-span-6 bg-[#21201f] p-7 sm:p-10 flex flex-col justify-between space-y-5">
              <div className="space-y-3.5">
                <p className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#d4bf6b]">
                  Our Mission Is Design &amp; Develop
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-wide uppercase text-white leading-snug">
                  Company Profile &amp; Identity
                </h2>
                <p className="text-xs sm:text-sm leading-relaxed text-stone-300">
                  {bizName} develops residential apartments and 7/12 clear-title NA plots across{" "}
                  {city}. Built for <span className="text-stone-100">{audience}</span>.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/10 text-xs">
                  <div className="flex items-center gap-2 text-stone-300">
                    <Radio className="h-4 w-4 text-[#d4bf6b] shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-stone-400">
                        Instagram ID
                      </p>
                      <p className="font-semibold text-white">{igHandle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-stone-300">
                    <MapPin className="h-4 w-4 text-[#d4bf6b] shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-stone-400">
                        Region
                      </p>
                      <p className="font-semibold text-white">{city}, Maharashtra</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-stone-300">
                    <Building2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-stone-400">
                        Portfolio
                      </p>
                      <p className="font-semibold text-white">
                        {flatProjectsCount} Flats • {plotProjectsCount} Plots
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-stone-300">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-stone-400">
                        Instagram Sync
                      </p>
                      <p className="font-semibold text-white">
                        {metaLive ? "Connected Live" : "Local Preview"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  onClick={() => onNavigate("studio")}
                  className="border border-[#1f8a4c] bg-[#1f8a4c]/15 px-6 py-2.5 text-xs font-semibold tracking-wider uppercase text-emerald-300 hover:bg-[#1f8a4c]/30 transition cursor-pointer"
                >
                  Open Content Studio
                </button>
                <button
                  onClick={() => onNavigate("ig_live")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#d4bf6b] hover:text-white transition cursor-pointer"
                >
                  Live Instagram <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="md:col-span-6 relative min-h-[260px] bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/flat-interior.jpg"
                alt="Vivek Enterprises Interior Showcase"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Bottom 3-Column Architectural Stats Strip */}
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-start gap-4">
            <div>
              <p className="text-3xl font-extrabold text-white">{properties.length}</p>
              <p className="mt-1 text-[11px] font-bold tracking-[0.22em] uppercase text-[#d4bf6b]">
                Projects
              </p>
            </div>
            <p className="text-xs leading-relaxed text-stone-400">
              {flatProjectsCount} Residential Flats and {plotProjectsCount} NA Villa Plots in{" "}
              {bizName}&apos;s portfolio.
            </p>
          </div>

          <div className="flex items-start gap-4">
            <div>
              <p className="text-3xl font-extrabold text-white">{liveCount}</p>
              <p className="mt-1 text-[11px] font-bold tracking-[0.22em] uppercase text-[#d4bf6b]">
                Live Posts
              </p>
            </div>
            <p className="text-xs leading-relaxed text-stone-400">
              Published directly to <span className="text-stone-200">{igHandle}</span>.{" "}
              {pendingCount} draft(s) queued in Content Studio.
            </p>
          </div>

          <div className="flex items-start gap-4">
            <div>
              <p className="text-3xl font-extrabold text-white">{safeDocs}</p>
              <p className="mt-1 text-[11px] font-bold tracking-[0.22em] uppercase text-[#d4bf6b]">
                PDF Briefs
              </p>
            </div>
            <p className="text-xs leading-relaxed text-stone-400">
              Verified property brochures &amp; playbooks powering the RAG AI Assistant.
            </p>
          </div>
        </div>
      </section>

      {/* Warm Light Editorial Lower Portfolio & Quick Modules Section */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => onNavigate("studio")}
            className="card-modern p-5 text-left hover:border-[#1f6e43]/50 transition cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3f1ea] text-[#5c4f24]">
              <Camera className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-zinc-900">Content Studio</p>
            <p className="mt-1 text-xs text-zinc-500">
              Design Flats &amp; Plots posters and Soft Lo-Fi video Reels
            </p>
          </button>

          <button
            onClick={() => onNavigate("ig_live")}
            className="card-modern p-5 text-left hover:border-[#1f6e43]/50 transition cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf7f1] text-[#1f6e43]">
              <Radio className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-zinc-900">Live Instagram</p>
            <p className="mt-1 text-xs text-zinc-500">
              Real-time synced posts, reels &amp; likes from {igHandle}
            </p>
          </button>

          <button
            onClick={() => onNavigate("predict")}
            className="card-modern p-5 text-left hover:border-[#1f6e43]/50 transition cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3f1ea] text-[#5c4f24]">
              <TrendingUp className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-zinc-900">Sales Prediction</p>
            <p className="mt-1 text-xs text-zinc-500">
              3 / 6 / 9-month Flat &amp; Plot booking and IG reach forecast
            </p>
          </button>

          <button
            onClick={() => onNavigate("chat")}
            className="card-modern p-5 text-left hover:border-[#1f6e43]/50 transition cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf7f1] text-[#1f6e43]">
              <MessageSquare className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-zinc-900">AI &amp; PDFs</p>
            <p className="mt-1 text-xs text-zinc-500">
              Summarize uploaded PDFs and draft marketing calendars
            </p>
          </button>
        </div>

        {/* Active Flats & Plots Portfolio */}
        <div className="card-modern p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-zinc-900">
                {bizName} — Flats &amp; Plots Portfolio
              </h2>
              <p className="text-xs text-zinc-500">
                Click any project to open Content Studio and create an Instagram Post or Reel
              </p>
            </div>
            <button
              onClick={() => onNavigate("setup")}
              className="text-xs font-bold text-[#1f6e43] hover:underline cursor-pointer"
            >
              Manage Properties →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {properties.slice(0, 4).map((p) => (
              <div
                key={p.id}
                onClick={() => onNavigate("studio")}
                className="group cursor-pointer overflow-hidden rounded-xl border border-[#e6e3dc] bg-[#faf9f6] flex flex-col justify-between transition hover:border-[#1f6e43] hover:shadow-md"
              >
                <div className="relative h-32 w-full bg-zinc-200 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      p.image_url ||
                      (p.property_type === "plot"
                        ? "/images/plot-modern.jpg"
                        : "/images/flat-modern.jpg")
                    }
                    alt={p.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold uppercase text-zinc-900 shadow-xs">
                    {p.property_type}
                  </span>
                  {p.status === "fast_selling" && (
                    <span className="absolute top-2.5 right-2.5 rounded-full bg-[#1f6e43] px-2 py-0.5 text-[10px] font-bold text-white">
                      Fast Selling
                    </span>
                  )}
                </div>
                <div className="p-3.5 space-y-1">
                  <p className="text-sm font-bold text-zinc-900 truncate">{p.title}</p>
                  <p className="text-xs text-zinc-500 truncate">
                    {p.location} • {p.area_sqft} sq.ft
                  </p>
                  <div className="pt-1.5 flex items-center justify-between text-xs">
                    <span className="font-extrabold text-zinc-900">₹{p.price_lakhs}L</span>
                    <span className="font-semibold text-[#1f6e43] group-hover:underline">
                      Make Post →
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-xs text-zinc-500">
            <span>
              {bizName} • {city} • Instagram: <strong className="text-zinc-800">{igHandle}</strong>
            </span>
            <span className="inline-flex items-center gap-1 text-[#1f6e43] font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5" /> RERA &amp; Clear-Title Verified Workspace
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
