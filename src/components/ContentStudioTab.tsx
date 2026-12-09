"use client";

import { useState, type ChangeEvent } from "react";
import {
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Film,
  Hash,
  Heart,
  ImagePlus,
  Layers,
  Loader2,
  MessageCircle,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  XCircle,
} from "lucide-react";
import type { CampaignItem, PropertyItem, ReelSceneItem, SettingsData } from "@/types/cmo";

interface ContentStudioProps {
  properties: PropertyItem[];
  campaigns: CampaignItem[];
  settingsData: SettingsData | null;
  onRefresh: () => void;
}

const BUILTIN_PHOTOS = [
  { label: "Modern Flats Exterior", url: "/images/flat-modern.jpg", type: "flat" as const },
  { label: "Luxury Flat Interior", url: "/images/flat-interior.jpg", type: "flat" as const },
  { label: "Green Villa Plot Layout", url: "/images/plot-modern.jpg", type: "plot" as const },
];

const GOALS = [
  "Generate Site Visit Bookings",
  "Launch Price & Token Offer",
  "Clear Title & RERA Trust",
  "Weekend Open House Invite",
  "NRI & Investor Appreciation",
];

const TONES = ["Modern Luxury", "Trustworthy & Family", "Urgent Offer", "Investor ROI"];

const DESIGN_STYLES: Array<{
  id: "modern_mint" | "luxury_dark" | "split_card" | "bold_offer";
  name: string;
  desc: string;
}> = [
  { id: "modern_mint", name: "Modern Mint Glass", desc: "Editorial gradient with emerald accent" },
  { id: "luxury_dark", name: "Royal Onyx Gold", desc: "Luxury dark poster with warm gold frame" },
  { id: "split_card", name: "Split Architectural", desc: "Clean top-photo, crisp bottom info card" },
  { id: "bold_offer", name: "High-Impact Offer", desc: "Bold campaign headline & launch badge" },
];

function parseScenes(json: string): ReelSceneItem[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function ReelPlayer({ campaign }: { campaign: CampaignItem }) {
  const scenes = parseScenes(campaign.scenes_json);
  const [activeSlide, setActiveSlide] = useState(0);
  const [playingSlides, setPlayingSlides] = useState(false);

  if (campaign.video_url) {
    return (
      <div className="space-y-2.5">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm">
          <video
            src={campaign.video_url}
            poster={campaign.media_url}
            controls
            playsInline
            preload="metadata"
            className="mx-auto max-h-[420px] w-full object-contain"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#1f6e43]">
            <Film className="h-3.5 w-3.5" /> Multi-Scene H.264 MP4 Reel Ready
          </span>
          <a
            href={campaign.video_url}
            download={`vivek-reel-${campaign.id}.mp4`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3cb] bg-white px-3 py-1.5 font-semibold text-zinc-700 hover:border-[#1f6e43] hover:text-[#1f6e43] transition"
          >
            <Download className="h-3.5 w-3.5" /> Download .mp4
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={campaign.media_url}
          alt={campaign.headline}
          className="max-h-[400px] w-full object-contain"
        />
        {scenes.length > 0 && (
          <div className="absolute inset-x-3 bottom-3 rounded-xl bg-slate-900/85 p-3 text-white backdrop-blur-md">
            <div className="flex items-center justify-between text-[11px] text-indigo-200">
              <span>
                Scene {scenes[activeSlide]?.sceneNumber ?? 1} / {scenes.length} (
                {scenes[activeSlide]?.durationSec ?? "3s"})
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !playingSlides;
                  setPlayingSlides(next);
                  if (next) {
                    setActiveSlide((prev) => (prev + 1) % scenes.length);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold hover:bg-white/25"
              >
                {playingSlides ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                Next Scene
              </button>
            </div>
            <p className="mt-1 text-xs font-semibold text-white">
              {scenes[activeSlide]?.overlayText}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function ContentStudioTab({
  properties,
  campaigns,
  settingsData,
  onRefresh,
}: ContentStudioProps) {
  const [sourceMode, setSourceMode] = useState<"custom" | "inventory">(
    properties.length > 0 ? "inventory" : "custom"
  );
  const [selectedPropertyId, setSelectedPropertyId] = useState<number>(properties[0]?.id ?? 0);

  const [customSocietyName, setCustomSocietyName] = useState("");
  const [customPropertyType, setCustomPropertyType] = useState<"flat" | "plot">("flat");
  const [customLocation, setCustomLocation] = useState("");
  const [customAreaSqft, setCustomAreaSqft] = useState("1250");
  const [customPriceLakhs, setCustomPriceLakhs] = useState("85");
  const [customHighlights, setCustomHighlights] = useState(
    "RERA Approved • Covered Parking • Rooftop Garden"
  );

  const [contentType, setContentType] = useState<"post" | "reel">("post");
  const [templateStyle, setTemplateStyle] = useState<
    "modern_mint" | "luxury_dark" | "split_card" | "bold_offer"
  >("modern_mint");
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "4:5">("1:1");
  const [audioMode, setAudioMode] = useState<"ambient" | "silent">("ambient");
  const [goal, setGoal] = useState(GOALS[0]);
  const [tone, setTone] = useState(TONES[0]);
  const [customHeadline, setCustomHeadline] = useState("");
  const [customCta, setCustomCta] = useState('DM "INFO" on Instagram');
  const [customOffer, setCustomOffer] = useState("");

  const [customImageUrl, setCustomImageUrl] = useState<string>(BUILTIN_PHOTOS[0].url);
  const [reelBgUrls, setReelBgUrls] = useState<string[]>([
    BUILTIN_PHOTOS[0].url,
    BUILTIN_PHOTOS[1].url,
  ]);
  const [uploadedPhotos, setUploadedPhotos] = useState<Array<{ label: string; url: string }>>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [syncingInsights, setSyncingInsights] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [edits, setEdits] = useState<
    Record<
      number,
      {
        property_title: string;
        headline: string;
        subheadline: string;
        cta: string;
        caption: string;
        scheduledAt: string;
      }
    >
  >({});

  const allPhotos = [
    ...uploadedPhotos,
    ...BUILTIN_PHOTOS.map((p) => ({ label: p.label, url: p.url })),
  ];

  const metaConfigured = Boolean(settingsData?.integrations?.meta?.configured);
  const pendingCampaigns = campaigns.filter((c) => c.status === "pending_approval");
  const queueOrPublished = campaigns.filter((c) => c.status !== "pending_approval");

  function getEditState(c: CampaignItem) {
    if (edits[c.id]) return edits[c.id];
    const defaultSchedule = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16);
    return {
      property_title: c.property_title,
      headline: c.headline,
      subheadline: c.subheadline,
      cta: c.cta,
      caption: c.caption,
      scheduledAt: c.scheduled_at ? c.scheduled_at.slice(0, 16) : defaultSchedule,
    };
  }

  function updateEditField(
    c: CampaignItem,
    field: "property_title" | "headline" | "subheadline" | "cta" | "caption" | "scheduledAt",
    value: string
  ) {
    const current = getEditState(c);
    setEdits((prev) => ({
      ...prev,
      [c.id]: { ...current, [field]: value },
    }));
  }

  async function safeParseJson<T = Record<string, unknown>>(res: Response): Promise<T> {
    const text = await res.text();
    if (!text.trim()) {
      throw new Error(
        `Server returned an empty response (HTTP ${res.status}). On Render free tier it may have restarted — wait 15s and retry.`
      );
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(
        `Server returned HTTP ${res.status} (${text.slice(0, 90).replace(/<[^>]+>/g, "").trim() || "non-JSON"}). Please retry in a few seconds.`
      );
    }
  }

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload-image", {
        method: "POST",
        headers: { "ngrok-skip-browser-warning": "true" },
        body: fd,
      });
      const data = await safeParseJson<{ url?: string; imageUrl?: string; error?: string }>(res);
      if (!res.ok) throw new Error(data.error || "Upload failed");
      const uploadedUrl = (data.url || data.imageUrl || "") as string;
      const newPhoto = { label: file.name.slice(0, 26), url: uploadedUrl };
      setUploadedPhotos((prev) => [newPhoto, ...prev]);
      setCustomImageUrl(uploadedUrl);
      if (contentType === "reel") {
        setReelBgUrls((prev) => [uploadedUrl, ...prev.slice(0, 3)]);
      }
      setFeedback({ type: "ok", text: `Uploaded photo "${file.name}" for Vivek Enterprises.` });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Photo upload failed.",
      });
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  }

  function toggleReelPhoto(url: string) {
    setReelBgUrls((prev) => {
      if (prev.includes(url)) {
        return prev.length > 1 ? prev.filter((u) => u !== url) : prev;
      }
      return [...prev.slice(-3), url];
    });
  }

  async function handleGenerate() {
    if (sourceMode === "custom" && !customSocietyName.trim()) {
      setFeedback({ type: "err", text: "Please enter a Society / Project Name first." });
      return;
    }
    setGenerating(true);
    setFeedback(null);
    try {
      const payload =
        sourceMode === "inventory"
          ? {
              mode: "inventory",
              propertyId: selectedPropertyId || properties[0]?.id,
              contentType,
              templateStyle,
              aspectRatio,
              audioMode,
              goal,
              tone,
              customHeadline: customHeadline.trim() || undefined,
              customCta: customCta.trim() || undefined,
              customOffer: customOffer.trim() || undefined,
              includeContact: false,
              customImageUrl,
              reelBgUrls: contentType === "reel" ? reelBgUrls : undefined,
            }
          : {
              mode: "custom",
              customSocietyName: customSocietyName.trim(),
              customPropertyType,
              customLocation: customLocation.trim() || "Prime Location",
              customAreaSqft: Number(customAreaSqft) || 1200,
              customPriceLakhs: Number(customPriceLakhs) || 75,
              customHighlights: customHighlights.trim(),
              customImageUrl,
              reelBgUrls: contentType === "reel" ? reelBgUrls : undefined,
              contentType,
              templateStyle,
              aspectRatio,
              audioMode,
              goal,
              tone,
              customHeadline: customHeadline.trim() || undefined,
              customCta: customCta.trim() || undefined,
              customOffer: customOffer.trim() || undefined,
              includeContact: false,
            };

      const res = await fetch("/api/campaigns/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify(payload),
      });
      const data = await safeParseJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || "Failed to generate campaign");
      setFeedback({
        type: "ok",
        text: `${contentType === "reel" ? "Video Reel" : "Instagram Poster"} generated and added to Approval Queue!`,
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Generation failed.",
      });
    } finally {
      setGenerating(false);
    }
  }

  async function handleCampaignAction(
    c: CampaignItem,
    action: "re_render" | "approve_publish" | "approve_schedule" | "reject"
  ) {
    setActionId(c.id);
    setFeedback(null);
    const e = getEditState(c);
    try {
      const res = await fetch(`/api/campaigns/${c.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({
          action,
          property_title: e.property_title,
          headline: e.headline,
          subheadline: e.subheadline,
          cta: e.cta,
          caption: e.caption,
          scheduledAt: action === "approve_schedule" ? e.scheduledAt : undefined,
        }),
      });
      const data = await safeParseJson<{
        error?: string;
        publishResult?: { error?: string };
        campaign?: CampaignItem;
      }>(res);
      if (!res.ok) throw new Error(data.error || `Action ${action} failed`);

      if (action === "approve_publish" && data.publishResult?.error) {
        setFeedback({
          type: "err",
          text: `Instagram upload note: ${data.publishResult.error}`,
        });
      } else {
        const msgMap = {
          re_render: "Poster preview & copy updated!",
          approve_publish:
            data.campaign?.publish_mode === "live"
              ? "Published live to @vivek_enterprises28 Instagram!"
              : "Approved in Preview mode (open via ngrok HTTPS link to publish live).",
          approve_schedule: `Scheduled for ${e.scheduledAt.replace("T", " ")}.`,
          reject: "Campaign rejected and moved to history.",
        };
        setFeedback({ type: "ok", text: msgMap[action] });
      }
      onRefresh();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Action failed.",
      });
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(id: number) {
    setActionId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/campaigns/${id}`, {
        method: "DELETE",
        headers: { "ngrok-skip-browser-warning": "true" },
      });
      if (!res.ok) throw new Error("Failed to delete campaign");
      setFeedback({ type: "ok", text: "Campaign removed from workspace." });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Delete failed.",
      });
    } finally {
      setActionId(null);
    }
  }

  async function handleSyncInsights() {
    setSyncingInsights(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/campaigns/sync-insights", {
        method: "POST",
        headers: { "ngrok-skip-browser-warning": "true" },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sync failed");
      setFeedback({
        type: "ok",
        text: data.message || `Synced metrics across ${data.synced ?? 0} campaigns.`,
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Could not sync Instagram insights.",
      });
    } finally {
      setSyncingInsights(false);
    }
  }

  function handleCopyCaption(c: CampaignItem) {
    const text = `${c.caption}\n\n${c.hashtags}`;
    navigator.clipboard.writeText(text);
    setCopiedId(c.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="card-modern flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="pill-indigo">Content Studio • Posts &amp; Video Reels</span>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900">
            Create Flats &amp; Plots Posts &amp; Video Reels
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Generate designer Instagram creatives, soft Lo-Fi piano H.264 Reels, edit copy, and
            approve before uploading to Vivek Enterprises Instagram.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold ${
              metaConfigured
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                metaConfigured ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
              }`}
            />
            {metaConfigured ? "Instagram Auto-Upload Active" : "Preview Mode (No Live IG)"}
          </div>
          <button
            type="button"
            onClick={handleSyncInsights}
            disabled={syncingInsights}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#f8faff] px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingInsights ? "animate-spin" : ""}`} />
            {syncingInsights ? "Syncing..." : "Sync Live IG Metrics"}
          </button>
        </div>
      </div>

      {/* Status Alert */}
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-4 text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Section 1: Creative Builder */}
      <div className="card-modern p-6">
        <div className="flex flex-col gap-4 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f3f1ea] text-[#5c4f24]">
              <Wand2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900">1. Design Campaign Creative</h3>
              <p className="text-xs text-zinc-500">
                Choose a Vivek Enterprises project or enter custom society details
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-[#d6d3cb] bg-[#faf9f6] p-1">
            <button
              type="button"
              onClick={() => setSourceMode("inventory")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                sourceMode === "inventory"
                  ? "bg-[#1f2022] text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              From Portfolio ({properties.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("custom")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                sourceMode === "custom"
                  ? "bg-[#1f2022] text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Custom Society / Offer
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            {sourceMode === "inventory" ? (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Select Property from Vivek Enterprises Inventory
                </label>
                {properties.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-[#f8faff] p-4 text-xs text-slate-500">
                    No inventory items added yet. Switch to &ldquo;Custom Society / Offer&rdquo; or
                    add listings in Company Profile.
                  </div>
                ) : (
                  <select
                    value={selectedPropertyId}
                    onChange={(e) => setSelectedPropertyId(Number(e.target.value))}
                    className="input-dark w-full px-3.5 py-2.5 text-sm font-medium"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.property_type === "flat" ? "Flat" : "Plot"} • {p.location} •
                        ₹{p.price_lakhs}L)
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div className="grid gap-3.5 rounded-2xl border border-slate-200 bg-[#f8faff] p-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Society / Project Name *
                  </label>
                  <input
                    value={customSocietyName}
                    onChange={(e) => setCustomSocietyName(e.target.value)}
                    placeholder="e.g. Skyline Crest 2 BHK Residences"
                    className="input-dark w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Category
                  </label>
                  <select
                    value={customPropertyType}
                    onChange={(e) => setCustomPropertyType(e.target.value as "flat" | "plot")}
                    className="input-dark w-full px-3 py-2 text-sm"
                  >
                    <option value="flat">Residential Flat / Apartment</option>
                    <option value="plot">NA Residential / Villa Plot</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Location / Corridor
                  </label>
                  <input
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder="e.g. Wakad West, Pune"
                    className="input-dark w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Area (sq.ft)
                  </label>
                  <input
                    type="number"
                    value={customAreaSqft}
                    onChange={(e) => setCustomAreaSqft(e.target.value)}
                    className="input-dark w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Starting Price (₹ Lakhs)
                  </label>
                  <input
                    type="number"
                    value={customPriceLakhs}
                    onChange={(e) => setCustomPriceLakhs(e.target.value)}
                    className="input-dark w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Key Highlights
                  </label>
                  <input
                    value={customHighlights}
                    onChange={(e) => setCustomHighlights(e.target.value)}
                    className="input-dark w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Format
                </label>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#d6d3cb] bg-[#faf9f6] p-1">
                  <button
                    type="button"
                    onClick={() => setContentType("post")}
                    className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                      contentType === "post"
                        ? "bg-[#1f2022] text-white shadow-sm"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" /> Post
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentType("reel")}
                    className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                      contentType === "reel"
                        ? "bg-[#1f2022] text-white shadow-sm"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    <Video className="h-3.5 w-3.5" /> Reel
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Aspect Ratio
                </label>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#d6d3cb] bg-[#faf9f6] p-1">
                  {(["1:1", "4:5"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAspectRatio(r)}
                      className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                        aspectRatio === r
                          ? "bg-[#1f2022] text-white shadow-sm"
                          : "text-zinc-600 hover:text-zinc-900"
                      }`}
                    >
                      {r === "1:1" ? "1:1 Square" : "4:5 Portrait"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Reel Music
                </label>
                {contentType === "reel" ? (
                  <button
                    type="button"
                    onClick={() => setAudioMode((m) => (m === "ambient" ? "silent" : "ambient"))}
                    className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
                      audioMode === "ambient"
                        ? "border-[#c3e4cf] bg-[#edf7f1] text-[#1f6e43]"
                        : "border-[#d6d3cb] bg-[#faf9f6] text-zinc-500"
                    }`}
                  >
                    {audioMode === "ambient" ? (
                      <>
                        <Volume2 className="h-3.5 w-3.5" /> Soft Lo-Fi Piano Chords
                      </>
                    ) : (
                      <>
                        <VolumeX className="h-3.5 w-3.5" /> Silent Reel
                      </>
                    )}
                  </button>
                ) : (
                  <div className="flex h-[38px] items-center justify-center rounded-xl border border-[#e6e3dc] bg-[#faf9f6] text-xs text-zinc-400">
                    Static Poster Mode
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Poster Design Style
              </label>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {DESIGN_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setTemplateStyle(st.id)}
                    className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                      templateStyle === st.id
                        ? "border-[#1f6e43] bg-[#edf7f1]/70 ring-2 ring-[#1f6e43]/15"
                        : "border-[#e6e3dc] bg-white hover:border-zinc-300"
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        templateStyle === st.id ? "text-[#1f6e43]" : "text-zinc-900"
                      }`}
                    >
                      {st.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">{st.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Campaign Goal
                </label>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="input-dark w-full px-3.5 py-2.5 text-sm"
                >
                  {GOALS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Special Offer / Hook (Optional)
                </label>
                <input
                  value={customOffer}
                  onChange={(e) => setCustomOffer(e.target.value)}
                  placeholder="e.g. Zero Floor-Rise + ₹51K Token"
                  className="input-dark w-full px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Custom Headline Override (Optional)
                </label>
                <input
                  value={customHeadline}
                  onChange={(e) => setCustomHeadline(e.target.value)}
                  placeholder="Auto-written by Gemini AI if blank"
                  className="input-dark w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Call-To-Action Badge
                </label>
                <input
                  value={customCta}
                  onChange={(e) => setCustomCta(e.target.value)}
                  className="input-dark w-full px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Creative Tone
              </label>
              <div className="flex flex-wrap gap-2">
                {TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      tone === t
                        ? "bg-[#1f2022] text-white shadow-sm"
                        : "border border-[#d6d3cb] bg-[#faf9f6] text-zinc-600 hover:border-[#1f6e43]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-5 rounded-2xl border border-[#e6e3dc] bg-[#faf9f6] p-5 lg:col-span-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-zinc-900">
                    {contentType === "reel"
                      ? `Select Multi-Photo Reel Scenes (${reelBgUrls.length} chosen)`
                      : "Select Property Backdrop Photo"}
                  </h4>
                  <p className="text-xs text-zinc-500">
                    {contentType === "reel"
                      ? "Pick 1 to 4 scenes stitched cleanly into your H.264 MP4 reel"
                      : "Choose a stock render or upload your real site photograph"}
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-800 border border-[#d6d3cb] shadow-sm hover:border-[#1f6e43] hover:text-[#1f6e43] transition">
                  {uploadingPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>Upload Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    disabled={uploadingPhoto}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
                {allPhotos.map((p) => {
                  const isSelected =
                    contentType === "reel"
                      ? reelBgUrls.includes(p.url)
                      : customImageUrl === p.url;
                  const orderIdx = reelBgUrls.indexOf(p.url);
                  return (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() =>
                        contentType === "reel" ? toggleReelPhoto(p.url) : setCustomImageUrl(p.url)
                      }
                      className={`group relative overflow-hidden rounded-xl border-2 text-left transition cursor-pointer ${
                        isSelected
                          ? "border-[#1f6e43] ring-2 ring-[#1f6e43]/20"
                          : "border-[#e6e3dc] hover:border-zinc-300"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={p.label} className="h-24 w-full object-cover" />
                      <div className="bg-white px-2.5 py-1.5">
                        <p className="truncate text-[11px] font-semibold text-zinc-700">
                          {p.label}
                        </p>
                      </div>
                      {isSelected && (
                        <span className="absolute right-2 top-2 inline-flex h-5 items-center rounded-full bg-[#1f6e43] px-2 text-[10px] font-bold text-white shadow">
                          {contentType === "reel" ? `Scene ${orderIdx + 1}` : "Selected"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1f2022] px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#313336] transition disabled:opacity-60 cursor-pointer"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {contentType === "reel"
                    ? "Rendering H.264 Reel + Soft Piano Audio..."
                    : "Designing High-Res Creative with Gemini..."}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {contentType === "reel"
                    ? "Generate Multi-Scene Instagram Reel"
                    : "Generate Instagram Campaign Poster"}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Section 2: Approval Queue */}
      <div className="card-modern p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                2. Pending Approval Queue ({pendingCampaigns.length})
              </h3>
              <p className="text-xs text-slate-500">
                Edit copy, re-render poster preview, schedule, or publish straight to Instagram
              </p>
            </div>
          </div>
          <span className="pill-mint">Human-in-the-Loop Safety Gate</span>
        </div>

        {pendingCampaigns.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-[#f8faff] p-8 text-center">
            <ImagePlus className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              No drafts waiting for approval
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Generate a Post or Video Reel above to review and approve it here.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {pendingCampaigns.map((c) => {
              const edit = getEditState(c);
              const scenes = parseScenes(c.scenes_json);
              const busy = actionId === c.id;
              return (
                <div
                  key={c.id}
                  className="grid gap-6 rounded-2xl border border-slate-200 bg-[#fbfcff] p-5 lg:grid-cols-12"
                >
                  <div className="space-y-3 lg:col-span-5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1ea] px-2.5 py-1 text-[11px] font-bold text-[#5c4f24]">
                        {c.content_type === "reel" ? (
                          <Film className="h-3 w-3" />
                        ) : (
                          <Camera className="h-3 w-3" />
                        )}
                        {c.content_type.toUpperCase()} •{" "}
                        {c.ai_source === "gemini" ? "Gemini AI" : "Studio Template"}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        Best time: {c.best_time}
                      </span>
                    </div>

                    {c.content_type === "reel" ? (
                      <ReelPlayer campaign={c} />
                    ) : (
                      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={c.media_url}
                          alt={c.headline}
                          className="max-h-[420px] w-full object-contain"
                        />
                      </div>
                    )}

                    {c.content_type === "reel" && scenes.length > 0 && (
                      <div className="rounded-xl border border-[#e6e3dc] bg-white p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-zinc-700">
                          <span className="flex items-center gap-1">
                            <Music2 className="h-3.5 w-3.5 text-[#1f6e43]" />
                            {c.audio_vibe || "Soft Lo-Fi Piano Chords"}
                          </span>
                          <span className="text-zinc-400">{scenes.length} Scenes</span>
                        </div>
                        {scenes.map((sc) => (
                          <div
                            key={sc.sceneNumber}
                            className="rounded-lg bg-[#faf9f6] px-2.5 py-1.5 text-[11px] text-zinc-600"
                          >
                            <span className="font-bold text-[#5c4f24]">
                              S{sc.sceneNumber} ({sc.durationSec}):
                            </span>{" "}
                            {sc.overlayText}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Society Name
                          </label>
                          <input
                            value={edit.property_title}
                            onChange={(e) => updateEditField(c, "property_title", e.target.value)}
                            className="input-dark w-full px-3 py-2 text-sm font-medium"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            CTA Button Text
                          </label>
                          <input
                            value={edit.cta}
                            onChange={(e) => updateEditField(c, "cta", e.target.value)}
                            className="input-dark w-full px-3 py-2 text-sm font-medium"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Poster Headline
                        </label>
                        <input
                          value={edit.headline}
                          onChange={(e) => updateEditField(c, "headline", e.target.value)}
                          className="input-dark w-full px-3 py-2 text-sm font-semibold"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Subheadline
                        </label>
                        <input
                          value={edit.subheadline}
                          onChange={(e) => updateEditField(c, "subheadline", e.target.value)}
                          className="input-dark w-full px-3 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Instagram Caption
                          </label>
                          <button
                            type="button"
                            onClick={() => handleCopyCaption(c)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1f6e43] hover:underline cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedId === c.id ? "Copied!" : "Copy Caption & Tags"}
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={edit.caption}
                          onChange={(e) => updateEditField(c, "caption", e.target.value)}
                          className="input-dark w-full px-3 py-2 text-xs leading-relaxed"
                        />
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-[#5c4f24]">
                          <Hash className="h-3 w-3" />
                          <span className="truncate">{c.hashtags}</span>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 border-t border-slate-200 pt-4">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCampaignAction(c, "re_render")}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Update Poster Preview With My Edits
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCampaignAction(c, "reject")}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition disabled:opacity-50 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(c.id)}
                          className="ml-auto inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>

                      <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <Clock className="h-4 w-4 text-[#1f6e43]" />
                          <input
                            type="datetime-local"
                            value={edit.scheduledAt}
                            onChange={(e) => updateEditField(c, "scheduledAt", e.target.value)}
                            className="input-dark px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleCampaignAction(c, "approve_schedule")}
                            className="rounded-xl border border-[#c3e4cf] bg-[#edf7f1] px-3 py-2 text-xs font-bold text-[#1f6e43] hover:bg-[#dff1e6] transition disabled:opacity-50 cursor-pointer"
                          >
                            Approve &amp; Schedule
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCampaignAction(c, "approve_publish")}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1f6e43] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#195936] transition disabled:opacity-50 cursor-pointer"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          Approve &amp; Auto-Upload Now
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 3: Scheduled / Published History */}
      <div className="card-modern p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              3. Published &amp; Scheduled Campaigns ({queueOrPublished.length})
            </h3>
            <p className="text-xs text-slate-500">
              Manage published campaigns and view live Instagram permalinks
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#f8faff] px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 transition cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Check Queue
          </button>
        </div>

        {queueOrPublished.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No scheduled or published Instagram campaigns yet.
          </p>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {queueOrPublished.map((c) => {
              const busy = actionId === c.id;
              return (
                <div
                  key={c.id}
                  className="flex gap-4 rounded-2xl border border-slate-200 bg-[#fbfcff] p-4"
                >
                  <div className="h-24 w-24 flex-shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={c.media_url}
                      alt={c.headline}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="truncate text-sm font-bold text-slate-900">
                          {c.property_title}
                        </p>
                        <p className="truncate text-xs text-slate-500">{c.headline}</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          c.status === "published"
                            ? "bg-[#edf7f1] text-[#1f6e43] border border-[#c3e4cf]"
                            : c.status === "approved"
                            ? "bg-[#f3f1ea] text-[#5c4f24] border border-[#dfd9c8]"
                            : c.status === "failed"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-zinc-100 text-zinc-600 border border-zinc-200"
                        }`}
                      >
                        {c.status === "published"
                          ? c.publish_mode === "live"
                            ? "Live on IG"
                            : "Preview Published"
                          : c.status}
                      </span>
                    </div>

                    {c.error_message && (
                      <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 border border-rose-200">
                        {c.error_message}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1f6e43]">
                        <TrendingUp className="h-3.5 w-3.5" /> {(c.ig_reach || 0).toLocaleString()}{" "}
                        Reach
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5 text-[#7c6a2b]" /> {c.ig_likes ?? 0}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="h-3.5 w-3.5 text-zinc-600" />{" "}
                        {c.ig_comments ?? 0}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {c.ig_permalink && (
                        <a
                          href={c.ig_permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#c3e4cf] bg-[#edf7f1] px-2.5 py-1 text-[11px] font-bold text-[#1f6e43] hover:bg-[#dff1e6]"
                        >
                          <CheckCircle2 className="h-3 w-3" /> View on IG{" "}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {(c.status === "failed" || c.status === "approved") && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCampaignAction(c, "approve_publish")}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1f2022] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#313336] disabled:opacity-50 cursor-pointer"
                        >
                          <Send className="h-3 w-3" />{" "}
                          {c.status === "failed" ? "Retry Upload" : "Upload Now"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(c.id)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
