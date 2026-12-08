"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ExternalLink,
  Film,
  Heart,
  Info,
  Loader2,
  MessageCircle,
  Radio,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import type { CampaignItem, SettingsData } from "@/types/cmo";

interface LiveInstagramTabProps {
  campaigns: CampaignItem[];
  settingsData: SettingsData | null;
  onRefresh: () => void;
}

export function LiveInstagramTab({
  campaigns,
  settingsData,
  onRefresh,
}: LiveInstagramTabProps) {
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [permissionMissing, setPermissionMissing] = useState(false);
  const [igAccountTotal, setIgAccountTotal] = useState<number | null>(null);
  const initialSyncedRef = useRef(false);

  const liveCampaigns = campaigns.filter(
    (c) => c.status === "published" && c.publish_mode === "live"
  );

  const totalLikes = liveCampaigns.reduce((sum, c) => sum + Number(c.ig_likes || 0), 0);
  const totalComments = liveCampaigns.reduce((sum, c) => sum + Number(c.ig_comments || 0), 0);
  const totalReach = liveCampaigns.reduce((sum, c) => sum + Number(c.ig_reach || 0), 0);
  const postsCount = liveCampaigns.filter((c) => c.content_type === "post").length;
  const reelsCount = liveCampaigns.filter((c) => c.content_type === "reel").length;

  const igHandle = settingsData?.settings.instagram_handle || "@vivek_enterprises28";

  async function runLiveSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/campaigns/sync-insights", {
        method: "POST",
        headers: { "ngrok-skip-browser-warning": "true" },
      });
      const json = (await res.json()) as {
        message?: string;
        insightsPermissionMissing?: boolean;
        igAccountTotal?: number;
      };
      if (typeof json.igAccountTotal === "number") {
        setIgAccountTotal(json.igAccountTotal);
      }
      setPermissionMissing(Boolean(json.insightsPermissionMissing));
      if (json.message) setSyncMsg(json.message);
      onRefresh();
    } catch {
      setSyncMsg("Could not reach Meta Graph API right now. Please retry.");
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    if (initialSyncedRef.current) return;
    initialSyncedRef.current = true;
    void runLiveSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="card-modern p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="pill-mint">Real-Time Meta Graph API Tracking</span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-900 inline-flex items-center gap-2.5">
            <Radio className="h-6 w-6 text-[#1f6e43]" />
            Live Instagram Tracker — {igHandle}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-500">
            Displays strictly live posts, reels, likes, comments, and views/reach synced from{" "}
            <strong className="text-zinc-800">{igHandle}</strong> (separated cleanly from sample
            sales records).
          </p>
        </div>

        <button
          onClick={runLiveSync}
          disabled={syncing}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1f2022] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#313336] transition disabled:opacity-50 cursor-pointer shrink-0"
        >
          {syncing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {syncing ? "Syncing Meta API..." : "Sync Live Instagram Now"}
        </button>
      </div>

      {/* Sync / Permission Notice */}
      {syncMsg && (
        <div
          className={`rounded-2xl border px-4 py-3.5 text-xs font-medium flex items-start gap-2.5 ${
            permissionMissing
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <Info
            className={`h-4 w-4 shrink-0 mt-0.5 ${
              permissionMissing ? "text-amber-600" : "text-emerald-600"
            }`}
          />
          <div className="space-y-1">
            <p>{syncMsg}</p>
            {permissionMissing && (
              <p className="text-[11px] text-amber-800">
                Posts, Reels, Likes, and Comments are syncing properly. Meta blocks only the{" "}
                <strong>Reach / Views</strong> number until the{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-amber-950">
                  instagram_manage_insights
                </code>{" "}
                permission is checked when generating your Meta Access Token.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Live Metrics Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-modern p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Live IG Posts &amp; Reels
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {igAccountTotal ?? liveCampaigns.length}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#5c4f24]">
            {postsCount} Posts • {reelsCount} Reels synced
          </p>
        </div>

        <div className="card-modern p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Live Likes (Meta)
          </p>
          <p className="mt-2 text-3xl font-extrabold text-zinc-900 inline-flex items-center gap-2">
            <Heart className="h-6 w-6 text-[#7c6a2b]" /> {totalLikes.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Directly from Instagram API</p>
        </div>

        <div className="card-modern p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Live Comments (Meta)
          </p>
          <p className="mt-2 text-3xl font-extrabold text-zinc-900 inline-flex items-center gap-2">
            <MessageCircle className="h-6 w-6 text-zinc-600" /> {totalComments.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Direct buyer comments</p>
        </div>

        <div className="card-modern p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Live Reach / Views
          </p>
          <p className="mt-2 text-3xl font-extrabold text-[#1f6e43] inline-flex items-center gap-2">
            <TrendingUp className="h-6 w-6" /> {totalReach.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {permissionMissing ? "Awaiting instagram_manage_insights" : "Meta Graph API Reach"}
          </p>
        </div>
      </div>

      {/* Live Published Media Table */}
      <div className="card-modern overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Synced Live Media on {igHandle} ({liveCampaigns.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every post &amp; reel synced directly from your Instagram Business profile
            </p>
          </div>
        </div>

        {liveCampaigns.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No live Instagram posts synced yet. Click &ldquo;Sync Live Instagram Now&rdquo; above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#faf9f6] text-[11px] uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Media</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Published</th>
                  <th className="px-4 py-3">Likes</th>
                  <th className="px-4 py-3">Comments</th>
                  <th className="px-4 py-3">Reach / Views</th>
                  <th className="px-4 py-3">Instagram Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {liveCampaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-[#faf9f6] transition">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={c.media_url}
                            alt={c.property_title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 truncate max-w-[260px]">
                            {c.property_title}
                          </p>
                          <p className="text-[11px] text-zinc-500 truncate max-w-[260px]">
                            {c.headline}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#f3f1ea] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#5c4f24]">
                        {c.content_type === "reel" ? (
                          <Film className="h-3 w-3" />
                        ) : (
                          <Camera className="h-3 w-3" />
                        )}
                        {c.content_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {(c.published_at || c.created_at || "").slice(0, 10)}
                    </td>
                    <td className="px-4 py-3 font-bold text-zinc-900">
                      {(c.ig_likes || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-bold text-zinc-700">
                      {(c.ig_comments || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#1f6e43]">
                      {(c.ig_reach || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      {c.ig_permalink ? (
                        <a
                          href={c.ig_permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#1f6e43] hover:underline font-semibold"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
