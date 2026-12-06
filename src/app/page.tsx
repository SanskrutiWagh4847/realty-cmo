"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Building2,
  Camera,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  RefreshCw,
  Settings,
  TrendingUp,
} from "lucide-react";
import { AuthView } from "@/components/AuthView";
import { OverviewTab } from "@/components/OverviewTab";
import { ContentStudioTab } from "@/components/ContentStudioTab";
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
      const [pRes, cRes, sRes, dRes, chRes, setRes] = await Promise.all([
        fetch("/api/properties").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/campaigns").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/sales").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/documents").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/chat").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/settings").then((r) => (r.ok ? r.json() : null)),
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
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user || null);
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (!user) return;
    loadAll();
    const timer = setInterval(() => {
      fetch("/api/campaigns")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.campaigns) {
            setCampaigns(d.campaigns);
            setLastSynced(new Date().toLocaleTimeString());
          }
        })
        .catch(() => {});
    }, 20000);
    return () => clearInterval(timer);
  }, [user, loadAll]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setProperties([]);
    setCampaigns([]);
    setDocuments([]);
    setMessages([]);
    setSalesData(null);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4FAF7] text-sm font-medium text-emerald-800">
        Loading RealtyCMO...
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

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: "studio",
      label: "Content Studio",
      icon: <Camera className="h-4 w-4" />,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: "sales", label: "Sales Analysis", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "predict", label: "Predict Sales", icon: <TrendingUp className="h-4 w-4" /> },
    { id: "chat", label: "CMO Chatbot & Docs", icon: <MessageSquare className="h-4 w-4" /> },
    { id: "setup", label: "Setup & Keys", icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Modern Architectural Slate Sidebar */}
      <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-800 bg-slate-950 text-slate-100 p-4 flex flex-col justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-sm">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">RealtyCMO</p>
              <p className="text-[11px] font-medium text-emerald-400">Flats & Plots AI</p>
            </div>
          </div>

          <nav className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                      : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <span className={active ? "text-emerald-400" : "text-slate-500"}>
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Logged-in Client Account Footer */}
        <div className="hidden md:flex flex-col gap-2.5 pt-4 border-t border-slate-800">
          <div className="rounded-xl bg-slate-900 p-3 border border-slate-800">
            <p className="text-xs font-bold text-white truncate">{user.full_name}</p>
            <p className="text-[11px] font-medium text-emerald-400 truncate">
              {user.business_name}
            </p>
            <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Real-Time Top Status Bar */}
        <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur px-5 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Real-Time Sync Active
            </span>
            <span className="text-slate-400">|</span>
            <span className="text-slate-600">
              AI:{" "}
              <strong className="text-slate-800">
                {settingsData?.integrations.geminiConfigured
                  ? settingsData.integrations.geminiModel
                  : "Not Connected"}
              </strong>
            </span>
            <span className="text-slate-400">|</span>
            <span className="text-slate-600">
              IG:{" "}
              <strong
                className={
                  settingsData?.integrations.meta.configured
                    ? "text-emerald-700"
                    : "text-amber-700"
                }
              >
                {settingsData?.integrations.meta.configured ? "Live Graph API" : "Sandbox"}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Activity className="h-3.5 w-3.5 text-emerald-600" />
              {lastSynced ? `Synced ${lastSynced}` : "Syncing..."}
            </span>
            <button
              onClick={loadAll}
              disabled={syncing}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} /> Sync
            </button>
            <button
              onClick={handleLogout}
              className="md:hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 cursor-pointer"
            >
              <LogOut className="h-3 w-3" /> Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 md:p-8 max-w-6xl w-full mx-auto">
          {tab === "overview" && (
            <OverviewTab
              onNavigate={setTab}
              properties={properties}
              campaigns={campaigns}
              documents={documents}
              salesKpis={salesData?.kpis || null}
              settingsData={settingsData}
            />
          )}
          {tab === "studio" && (
            <ContentStudioTab
              properties={properties}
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
          {tab === "predict" && <PredictSalesTab />}
          {tab === "chat" && (
            <ChatbotDocsTab
              documents={documents}
              messages={messages}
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
      </div>
    </div>
  );
}
