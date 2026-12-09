"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Building2,
  Camera,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Radio,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { AuthView } from "@/components/AuthView";
import { OverviewTab } from "@/components/OverviewTab";
import { ContentStudioTab } from "@/components/ContentStudioTab";
import { LiveInstagramTab } from "@/components/LiveInstagramTab";
import { SalesAnalysisTab } from "@/components/SalesAnalysisTab";
import { PredictSalesTab } from "@/components/PredictSalesTab";
import { ChatbotDocsTab } from "@/components/ChatbotDocsTab";
import { SetupTab } from "@/components/SetupTab";
import type {
  AuthUser,
  CampaignItem,
  ChatItem,
  DocumentItem,
  MonthlyAgg,
  PropertyItem,
  SaleItem,
  SettingsData,
  TabId,
} from "@/types/cmo";

export default function HomePage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [tab, setTab] = useState<TabId>("overview");
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [settingsData, setSettingsData] = useState<SettingsData | null>(null);
  const [lastSynced, setLastSynced] = useState<string>("");
  const [syncing, setSyncing] = useState(false);

  const [salesData, setSalesData] = useState<{
    records: SaleItem[];
    monthly: MonthlyAgg[];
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
    };
  } | null>(null);

  const loadAll = useCallback(async () => {
    setSyncing(true);
    try {
      const hdrs = { "ngrok-skip-browser-warning": "true" };
      const [pRes, cRes, sRes, dRes, chRes, setRes] = await Promise.all([
        fetch("/api/properties", { headers: hdrs }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/campaigns", { cache: "no-store", headers: hdrs }).then((r) =>
          r.ok ? r.json() : null
        ),
        fetch("/api/sales", { headers: hdrs }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/documents", { headers: hdrs }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/chat", { headers: hdrs }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/settings", { cache: "no-store", headers: hdrs }).then((r) =>
          r.ok ? r.json() : null
        ),
      ]);
      if (pRes) setProperties(pRes.properties || []);
      if (cRes) setCampaigns(cRes.campaigns || []);
      if (sRes) setSalesData(sRes);
      if (dRes) setDocuments(dRes.documents || []);
      if (chRes) setMessages(chRes.messages || []);
      if (setRes) setSettingsData(setRes);
      setLastSynced(new Date().toLocaleTimeString());
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    fetch("/api/auth/me", {
      cache: "no-store",
      signal: controller.signal,
      headers: { "ngrok-skip-browser-warning": "true" },
    })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d) => {
        if (!active) return;
        setUser(d.user || null);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
      })
      .finally(() => {
        clearTimeout(timer);
        if (active) setAuthChecked(true);
      });

    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    loadAll();
    const id = setInterval(() => {
      fetch("/api/campaigns", {
        cache: "no-store",
        headers: { "ngrok-skip-browser-warning": "true" },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((cRes) => {
          if (cRes?.campaigns) {
            setCampaigns(cRes.campaigns);
            setLastSynced(new Date().toLocaleTimeString());
          }
        })
        .catch(() => {});
    }, 30000);
    return () => clearInterval(id);
  }, [user, loadAll]);

  async function handleLogout() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "ngrok-skip-browser-warning": "true" },
    });
    setUser(null);
    setProperties([]);
    setCampaigns([]);
    setDocuments([]);
    setMessages([]);
    setSalesData(null);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f6f5f0] text-sm font-semibold text-zinc-700">
        <div className="h-8 w-8 rounded-full border-2 border-zinc-300 border-t-[#1f6e43] animate-spin" />
        Loading Vivek Enterprises Workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
        }}
      />
    );
  }

  const pendingCount = campaigns.filter((c) => c.status === "pending_approval").length;
  const companyDisplayName =
    settingsData?.settings.business_name || user.business_name || "Vivek Enterprises";

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "overview", label: "Home", icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
    {
      id: "studio",
      label: "Content Studio",
      icon: <Camera className="h-3.5 w-3.5" />,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: "ig_live", label: "Live Instagram", icon: <Radio className="h-3.5 w-3.5" /> },
    { id: "sales", label: "Sales & Reach", icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: "predict", label: "Sales Prediction", icon: <TrendingUp className="h-3.5 w-3.5" /> },
    { id: "chat", label: "AI & PDFs", icon: <MessageSquare className="h-3.5 w-3.5" /> },
    { id: "setup", label: "Company", icon: <Building2 className="h-3.5 w-3.5" /> },
  ];

  const isHome = tab === "overview";

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f5f0] text-zinc-900 overflow-x-hidden">
      {/* Unified Architectural Top Navigation Bar (Overlaid seamlessly on Home Hero, Crisp Bar on Other Tabs) */}
      <header
        className={
          isHome
            ? "absolute top-0 inset-x-0 z-30 bg-gradient-to-b from-black/75 via-black/40 to-transparent text-white"
            : "sticky top-0 z-30 bg-[#1e1f21] text-white border-b border-white/10 shadow-sm"
        }
      >
        <div className="mx-auto max-w-[1440px] px-3 sm:px-5">
          <div className="flex h-16 items-center justify-between gap-2 min-w-0">
            {/* Brand Logo */}
            <button
              onClick={() => setTab("overview")}
              className="flex items-center gap-2 text-left shrink-0 cursor-pointer"
            >
              <div className="flex h-8 w-8 items-center justify-center border border-[#d4bf6b]/55 bg-black/40 text-[#d4bf6b]">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold tracking-[0.12em] uppercase text-white truncate max-w-[140px] sm:max-w-[180px]">
                  {companyDisplayName}
                </p>
                <p className="text-[9.5px] tracking-[0.12em] uppercase text-stone-300 hidden sm:block truncate max-w-[160px]">
                  {settingsData?.settings.instagram_handle || "@vivek_enterprises28"}
                </p>
              </div>
            </button>

            {/* Desktop Centered Architectural Links */}
            <nav className="hidden xl:flex items-center gap-0.5 min-w-0 overflow-x-auto">
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`relative inline-flex items-center gap-1 px-2 py-2 text-[10.5px] font-bold uppercase tracking-[0.06em] whitespace-nowrap transition cursor-pointer ${
                      active
                        ? "text-[#e5d287]"
                        : "text-stone-200/85 hover:text-white"
                    }`}
                  >
                    {item.icon}
                    {item.label}
                    {item.badge !== undefined && (
                      <span className="ml-0.5 rounded-full bg-[#1f6e43] px-1.5 py-0.2 text-[10px] text-white">
                        {item.badge}
                      </span>
                    )}
                    {active && (
                      <span className="absolute inset-x-2 bottom-0.5 h-0.5 bg-[#d4bf6b]" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right Status & Actions (Pinned cleanly inside viewport) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 text-xs">
              <span
                className="hidden sm:inline-flex items-center gap-1.5 border border-white/15 bg-black/35 px-2 py-1 text-[10.5px] font-medium text-stone-200 whitespace-nowrap"
                title={lastSynced ? `Updated ${lastSynced}` : "Syncing"}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    settingsData?.integrations.meta.configured
                      ? "bg-emerald-400"
                      : "bg-amber-400"
                  }`}
                />
                {settingsData?.integrations.meta.configured ? "IG Live" : "IG Preview"}
              </span>

              <button
                onClick={loadAll}
                disabled={syncing}
                title="Refresh workspace data"
                className="inline-flex items-center gap-1 border border-white/25 bg-white/10 px-2 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-white hover:bg-white/20 transition cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>

              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1 border border-white/35 bg-black/45 px-2.5 py-1.5 text-[10.5px] font-bold uppercase tracking-wider text-white hover:bg-rose-600/80 hover:border-rose-400 transition cursor-pointer whitespace-nowrap"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Mobile/Laptop (<xl) Horizontal Scrollable Links */}
          <nav className="flex xl:hidden items-center gap-1.5 overflow-x-auto pb-2.5 pt-0.5">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap border transition cursor-pointer ${
                    active
                      ? "border-[#d4bf6b] bg-[#d4bf6b]/15 text-[#e5d287]"
                      : "border-white/15 bg-black/25 text-stone-200"
                  }`}
                >
                  {item.label}
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-[#1f6e43] px-1.5 text-[10px] text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      {isHome ? (
        <main className="flex-1 w-full">
          <OverviewTab
            onNavigate={setTab}
            properties={properties}
            campaigns={campaigns}
            documents={documents}
            salesKpis={salesData?.kpis || null}
            salesMonthly={salesData?.monthly || []}
            settingsData={settingsData}
          />
        </main>
      ) : (
        <main className="flex-1 mx-auto max-w-6xl w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 min-w-0">
          {tab === "studio" && (
            <ContentStudioTab
              properties={properties}
              campaigns={campaigns}
              settingsData={settingsData}
              onRefresh={loadAll}
            />
          )}
          {tab === "ig_live" && (
            <LiveInstagramTab
              campaigns={campaigns}
              settingsData={settingsData}
              onRefresh={loadAll}
            />
          )}
          {tab === "sales" && (
            <SalesAnalysisTab
              monthly={salesData?.monthly || []}
              records={salesData?.records || []}
              channels={salesData?.channels || []}
              kpis={salesData?.kpis || null}
              properties={properties}
              onRefresh={loadAll}
            />
          )}
          {tab === "predict" && <PredictSalesTab onNavigate={setTab} />}
          {tab === "chat" && (
            <ChatbotDocsTab
              documents={documents}
              messages={messages}
              companyName={companyDisplayName}
              onRefresh={loadAll}
            />
          )}
          {tab === "setup" && (
            <SetupTab
              properties={properties}
              settingsData={settingsData}
              onRefresh={loadAll}
            />
          )}
        </main>
      )}
    </div>
  );
}
