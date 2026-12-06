"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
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
  { label: "Modern Flats Exterior", url: "/images/flat-modern.jpg" },
  { label: "Luxury Flat Living Room", url: "/images/flat-interior.jpg" },
  { label: "Gated NA Plots Layout", url: "/images/plot-modern.jpg" },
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
  const [playing, setPlaying] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);

  useEffect(() => {
    if (!playing || scenes.length === 0) return;
    const timer = setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % scenes.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [playing, scenes.length]);

  // If server already rendered a real .mp4 video, render native HTML5 video player!
  if (campaign.video_url && campaign.video_url.endsWith(".mp4")) {
    return (
      <div className="space-y-3 w-full flex flex-col items-center">
        <video
          src={campaign.video_url}
          poster={campaign.media_url}
          controls
          playsInline
          className="aspect-[9/16] w-56 rounded-2xl border border-emerald-300 bg-black object-cover shadow-md"
        />
        <a
          href={campaign.video_url}
          download={`reel-${campaign.id}.mp4`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
        >
          <Download className="h-3.5 w-3.5" /> Download Reel (.mp4)
        </a>
      </div>
    );
  }

  const activeScene = scenes[sceneIndex];
  const bgImg =
    campaign.bg_image_url ||
    (campaign.property_type === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg");

  return (
    <div className="space-y-3">
      <div className="relative mx-auto aspect-[9/16] w-56 overflow-hidden rounded-2xl border border-emerald-300 shadow-md flex flex-col justify-between p-4 text-white">
        <img
          src={bgImg}
          alt={campaign.property_title}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-emerald-950/75 via-emerald-950/45 to-emerald-950/90" />

        <div className="relative z-10 flex items-center justify-between text-[10px]">
          <span className="rounded-full bg-emerald-500 px-2 py-0.5 font-bold tracking-wide text-white">
            9:16 REEL {scenes.length > 0 ? `• ${sceneIndex + 1}/${scenes.length}` : ""}
          </span>
          <span className="text-emerald-100">{activeScene?.durationSec || "0-15s"}</span>
        </div>

        <div className="relative z-10 space-y-2 my-auto">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            {campaign.property_title}
          </p>
          <p className="text-base font-bold leading-snug">
            {activeScene?.overlayText || campaign.headline}
          </p>
          <p className="text-[11px] leading-relaxed text-emerald-50 bg-black/45 rounded-lg p-2">
            {activeScene?.voiceover || campaign.subheadline}
          </p>
        </div>

        <div className="relative z-10 space-y-2">
          <div className="flex gap-1">
            {scenes.map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full ${
                  i === sceneIndex ? "bg-emerald-300" : "bg-white/30"
                }`}
              />
            ))}
          </div>
          <div className="rounded-lg bg-emerald-400 px-2.5 py-1.5 text-center text-[11px] font-bold text-emerald-950">
            {campaign.cta}
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
        >
          {playing ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? "Pause Preview" : "Play Scene Preview"}
        </button>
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
  const [sourceMode, setSourceMode] = useState<"custom" | "inventory">("custom");
  const [propertyId, setPropertyId] = useState<number>(properties[0]?.id || 1);

  const [customSocietyName, setCustomSocietyName] = useState("Verdant Mint Residency");
  const [customPropertyType, setCustomPropertyType] = useState<"flat" | "plot">("flat");
  const [customLocation, setCustomLocation] = useState("Baner-Wakad Corridor, Pune");
  const [customAreaSqft, setCustomAreaSqft] = useState("1250");
  const [customPriceLakhs, setCustomPriceLakhs] = useState("74");
  const [customHighlights, setCustomHighlights] = useState(
    "RERA Approved, Club House, Solar Rooftop, 2 Covered Parkings"
  );
  const [customHeadline, setCustomHeadline] = useState("");
  const [customCta, setCustomCta] = useState("");
  const [includeContact, setIncludeContact] = useState(true);
  const [templateStyle, setTemplateStyle] = useState<
    "modern_mint" | "luxury_dark" | "split_card" | "bold_offer"
  >("modern_mint");
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "4:5">("1:1");
  const [audioMode, setAudioMode] = useState<"ambient" | "silent">("ambient");
  const [reelPhotos, setReelPhotos] = useState<string[]>([
    "/images/flat-modern.jpg",
    "/images/flat-interior.jpg",
  ]);
  const [customImageUrl, setCustomImageUrl] = useState("/images/flat-modern.jpg");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [contentType, setContentType] = useState<"post" | "reel">("post");
  const [goal, setGoal] = useState("Book Weekend Site Visits");
  const [tone, setTone] = useState("Trustworthy & Modern");
  const [customOffer, setCustomOffer] = useState("Zero Floor-Rise + ₹51,000 Booking Token");
  const [generating, setGenerating] = useState(false);

  const [busyId, setBusyId] = useState<number | null>(null);
  const [scheduleInputs, setScheduleInputs] = useState<Record<number, string>>({});
  const [edits, setEdits] = useState<
    Record<
      number,
      {
        property_title?: string;
        headline?: string;
        subheadline?: string;
        cta?: string;
        caption?: string;
      }
    >
  >({});
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (properties.length > 0 && !properties.some((p) => p.id === propertyId)) {
      setPropertyId(properties[0].id);
    }
  }, [properties, propertyId]);

  const [syncingInsights, setSyncingInsights] = useState(false);

  async function syncLiveInsights() {
    setSyncingInsights(true);
    try {
      const res = await fetch("/api/campaigns/sync-insights", { method: "POST" });
      const data = await res.json();
      setToast({
        ok: true,
        text: `Synced live Instagram metrics for ${data.synced ?? 0} published post(s).`,
      });
      onRefresh();
    } finally {
      setSyncingInsights(false);
    }
  }

  const pendingCampaigns = campaigns.filter((c) => c.status === "pending_approval");
  const queueOrPublished = campaigns.filter((c) => c.status !== "pending_approval");

  async function handlePhotoUpload(file: File) {
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload-image", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.imageUrl) {
        setCustomImageUrl(data.imageUrl);
        setReelPhotos((prev) => [data.imageUrl, ...prev.filter((u) => u !== data.imageUrl)]);
        setToast({
          ok: true,
          text: "Uploaded custom society photo! It will be used on your next Post/Reel.",
        });
      } else {
        setToast({ ok: false, text: data.error || "Could not upload image." });
      }
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setToast(null);
    try {
      const payload =
        sourceMode === "custom"
          ? {
              mode: "custom",
              customSocietyName,
              customPropertyType,
              customLocation,
              customAreaSqft: Number(customAreaSqft),
              customPriceLakhs: Number(customPriceLakhs),
              customHighlights,
              customHeadline,
              customCta,
              includeContact,
              templateStyle,
              aspectRatio,
              audioMode,
              reelBgUrls: reelPhotos,
              customImageUrl,
              contentType,
              goal,
              tone,
              customOffer,
            }
          : {
              mode: "inventory",
              propertyId,
              customHeadline,
              customCta,
              includeContact,
              templateStyle,
              aspectRatio,
              audioMode,
              reelBgUrls: reelPhotos,
              customImageUrl,
              contentType,
              goal,
              tone,
              customOffer,
            };

      const res = await fetch("/api/campaigns/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ ok: false, text: data.error || "Failed to generate content." });
      } else {
        setToast({
          ok: true,
          text: `Generated ${contentType.toUpperCase()} for "${data.campaign.property_title}"! Review the preview below before approving.`,
        });
        onRefresh();
      }
    } finally {
      setGenerating(false);
    }
  }

  async function handleAction(
    camp: CampaignItem,
    action: "approve_publish" | "approve_schedule" | "reject" | "re_render"
  ) {
    setBusyId(camp.id);
    setToast(null);
    try {
      const e = edits[camp.id] || {};
      const scheduledAt = scheduleInputs[camp.id]
        ? new Date(scheduleInputs[camp.id]).toISOString()
        : new Date(Date.now() + 15 * 60 * 1000).toISOString();

      const res = await fetch(`/api/campaigns/${camp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          property_title: e.property_title,
          headline: e.headline,
          subheadline: e.subheadline,
          cta: e.cta,
          caption: e.caption,
          scheduledAt: action === "approve_schedule" ? scheduledAt : undefined,
        }),
      });
      const data = await res.json();
      setToast({
        ok: res.ok,
        text: data.message || data.error || "Updated campaign.",
      });
      onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: number) {
    await fetch(`/api/campaigns/${id}`, { method: "DELETE" });
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Custom Content Studio (Posts & Reels)
          </h1>
          <p className="text-sm text-slate-500">
            Customize society name, details & photo → Approve → Auto-Upload to{" "}
            <span className="font-semibold text-emerald-700">
              {settingsData?.settings.instagram_handle || "@your_instagram"}
            </span>
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            settingsData?.integrations.meta.configured
              ? "bg-emerald-100 text-emerald-800"
              : "bg-amber-50 text-amber-800 border border-amber-200"
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          {settingsData?.integrations.meta.configured
            ? "Meta Graph API: Live"
            : "Meta IG: Sandbox Mode"}
        </span>
      </div>

      {toast && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            toast.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-rose-300 bg-rose-50 text-rose-900"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-emerald-200 bg-white p-5 space-y-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-emerald-200 bg-emerald-50/70 p-1">
            <button
              type="button"
              onClick={() => setSourceMode("custom")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                sourceMode === "custom"
                  ? "bg-emerald-500 text-white shadow-xs"
                  : "text-emerald-800"
              }`}
            >
              Custom Society & Details
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("inventory")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                sourceMode === "inventory"
                  ? "bg-emerald-500 text-white shadow-xs"
                  : "text-emerald-800"
              }`}
            >
              Pick Saved Project
            </button>
          </div>

          <span className="text-xs font-medium text-emerald-700">
            {settingsData?.integrations.geminiConfigured
              ? `Powered by ${settingsData.integrations.geminiModel}`
              : "Local Smart Template (Add Gemini Key in Setup & Keys)"}
          </span>
        </div>

        {sourceMode === "custom" ? (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label className="text-xs font-semibold text-slate-700">
                Society / Project Name *
              </label>
              <input
                value={customSocietyName}
                onChange={(e) => setCustomSocietyName(e.target.value)}
                placeholder="e.g. Emerald Park Residences"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Property Type</label>
              <select
                value={customPropertyType}
                onChange={(e) => {
                  const val = e.target.value as "flat" | "plot";
                  setCustomPropertyType(val);
                  setCustomImageUrl(
                    val === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg"
                  );
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="flat">Flat / Apartment</option>
                <option value="plot">Residential / NA Plot</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Location</label>
              <input
                value={customLocation}
                onChange={(e) => setCustomLocation(e.target.value)}
                placeholder="e.g. Wakad, Pune"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Area (sq.ft)</label>
              <input
                type="number"
                value={customAreaSqft}
                onChange={(e) => setCustomAreaSqft(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Price (₹ Lakhs)</label>
              <input
                type="number"
                value={customPriceLakhs}
                onChange={(e) => setCustomPriceLakhs(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="text-xs font-semibold text-slate-700">
                Society Details / Amenities
              </label>
              <input
                value={customHighlights}
                onChange={(e) => setCustomHighlights(e.target.value)}
                placeholder="e.g. RERA Approved, Clubhouse, 24x7 Security"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        ) : (
          <div>
            <label className="text-xs font-semibold text-slate-700">Select Saved Flat or Plot</label>
            <select
              value={propertyId}
              onChange={(e) => setPropertyId(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.property_type.toUpperCase()}] {p.title} — {p.location} (₹{p.price_lakhs}L)
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 border-t border-emerald-100 pt-4">
          <div>
            <label className="text-xs font-semibold text-slate-700">Content Format</label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setContentType("post")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold cursor-pointer ${
                  contentType === "post"
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                <ImageIcon className="h-4 w-4" /> Post
              </button>
              <button
                type="button"
                onClick={() => setContentType("reel")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold cursor-pointer ${
                  contentType === "reel"
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                <Film className="h-4 w-4" /> Reel
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">
              Custom Poster Headline (Optional)
            </label>
            <input
              value={customHeadline}
              onChange={(e) => setCustomHeadline(e.target.value)}
              placeholder="Leave blank for AI headline"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Campaign Goal</label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option>Book Weekend Site Visits</option>
              <option>Generate WhatsApp Leads</option>
              <option>New Phase Launch</option>
              <option>Limited Units Urgency</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Special Offer / Hook</label>
            <input
              value={customOffer}
              onChange={(e) => setCustomOffer(e.target.value)}
              placeholder="e.g. Zero Stamp Duty This Week"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Advanced Design, Format & Contact Controls */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 border-t border-emerald-100 pt-4">
          <div>
            <label className="text-xs font-semibold text-slate-700">Design Style</label>
            <select
              value={templateStyle}
              onChange={(e) =>
                setTemplateStyle(
                  e.target.value as "modern_mint" | "luxury_dark" | "split_card" | "bold_offer"
                )
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="modern_mint">Modern Mint Overlay</option>
              <option value="split_card">Split Clean Photo Card</option>
              <option value="luxury_dark">Luxury Gold & Dark</option>
              <option value="bold_offer">Bold Offer Promo</option>
            </select>
          </div>

          {contentType === "post" ? (
            <div>
              <label className="text-xs font-semibold text-slate-700">Post Aspect Ratio</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as "1:1" | "4:5")}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="1:1">1:1 Square (1080×1080)</option>
                <option value="4:5">4:5 Tall Feed (1080×1350)</option>
              </select>
            </div>
          ) : (
            <div>
              <label className="text-xs font-semibold text-slate-700">Reel Background Music</label>
              <select
                value={audioMode}
                onChange={(e) => setAudioMode(e.target.value as "ambient" | "silent")}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="ambient">Warm Ambient Music + Transitions</option>
                <option value="silent">Silent Video Track</option>
              </select>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-slate-700">
              Custom CTA Text (Optional)
            </label>
            <input
              value={customCta}
              onChange={(e) => setCustomCta(e.target.value)}
              placeholder={includeContact ? "Auto (includes WhatsApp)" : "DM 'INFO' for Brochure"}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end">
            <label className="w-full flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-900 cursor-pointer">
              <input
                type="checkbox"
                checked={includeContact}
                onChange={(e) => setIncludeContact(e.target.checked)}
                className="h-4 w-4 accent-emerald-600 rounded"
              />
              <span>Include Contact Number on Post/Reel</span>
            </label>
          </div>
        </div>

        {contentType === "reel" && (
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 space-y-2">
            <p className="text-xs font-semibold text-emerald-900">
              Multi-Photo Reel Scenes (Select photos to cycle smoothly across scenes):
            </p>
            <div className="flex flex-wrap gap-2">
              {BUILTIN_PHOTOS.map((img) => {
                const selected = reelPhotos.includes(img.url);
                return (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() =>
                      setReelPhotos((prev) =>
                        selected
                          ? prev.length > 1
                            ? prev.filter((u) => u !== img.url)
                            : prev
                          : [...prev, img.url]
                      )
                    }
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      selected
                        ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    <img src={img.url} alt={img.label} className="h-6 w-8 rounded object-cover" />
                    {img.label} {selected ? "✓" : ""}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Poster / Reel Background Photo
            </label>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {uploadingPhoto ? "Uploading..." : "Upload Your Society Photo"}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePhotoUpload(f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            {BUILTIN_PHOTOS.map((img) => (
              <button
                key={img.url}
                type="button"
                onClick={() => setCustomImageUrl(img.url)}
                className={`flex items-center gap-2 rounded-xl border p-1.5 pr-3 text-xs font-medium transition cursor-pointer ${
                  customImageUrl === img.url
                    ? "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                <img src={img.url} alt={img.label} className="h-9 w-12 rounded-lg object-cover" />
                {img.label}
              </button>
            ))}
            {(customImageUrl.startsWith("/uploads/") || customImageUrl.startsWith("/api/media/")) && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500 bg-emerald-50 p-1.5 pr-3 text-xs font-semibold text-emerald-900">
                <img src={customImageUrl} alt="Custom upload" className="h-9 w-12 rounded-lg object-cover" />
                Your Uploaded Photo
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Tone:</span>
            {["Trustworthy & Modern", "High-Urgency Offer", "Luxury Lifestyle"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                className={`rounded-full px-3 py-1 border font-medium cursor-pointer ${
                  tone === t
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-600 disabled:opacity-60 cursor-pointer"
          >
            {generating ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {generating
              ? contentType === "reel"
                ? "Rendering MP4 Reel..."
                : "Generating JPEG Post..."
              : `Generate ${contentType === "reel" ? "Reel (.mp4)" : "Post (.jpg)"} for Approval`}
          </button>
        </div>
      </form>

      {/* Section 2: Approval Queue */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-600" />
            2. Waiting for Your Approval ({pendingCampaigns.length})
          </h2>
          <span className="text-xs text-slate-500">
            Edit any field & click Update Poster before approving.
          </span>
        </div>

        {pendingCampaigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-emerald-300 bg-white p-8 text-center text-sm text-slate-500">
            No Posts or Reels waiting for approval right now. Customize your details and generate one above!
          </div>
        ) : (
          <div className="space-y-4">
            {pendingCampaigns.map((camp) => {
              const scenes = parseScenes(camp.scenes_json);
              const e = edits[camp.id] || {};
              const titleVal = e.property_title ?? camp.property_title;
              const headVal = e.headline ?? camp.headline;
              const subVal = e.subheadline ?? camp.subheadline;
              const ctaVal = e.cta ?? camp.cta;
              const capVal = e.caption ?? camp.caption;

              return (
                <div
                  key={camp.id}
                  className="grid grid-cols-1 gap-6 rounded-2xl border-2 border-emerald-300 bg-white p-5 lg:grid-cols-12 shadow-xs"
                >
                  {/* Visual / Reel Preview */}
                  <div className="lg:col-span-4 flex flex-col items-center justify-center">
                    {camp.content_type === "reel" ? (
                      <ReelPlayer campaign={camp} />
                    ) : (
                      <div className="space-y-3 w-full max-w-[300px]">
                        <img
                          src={camp.media_url}
                          alt={camp.headline}
                          className="w-full aspect-square rounded-2xl border border-emerald-200 object-cover shadow-sm"
                        />
                        <a
                          href={camp.media_url}
                          download={`instagram-post-${camp.id}.jpg`}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <Download className="h-3.5 w-3.5" /> Download Post (.jpg)
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Live Customizer & Approval Actions */}
                  <div className="lg:col-span-8 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            Waiting Approval
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            {camp.content_type.toUpperCase()} • {camp.property_type.toUpperCase()}
                          </span>
                          <span className="text-xs text-slate-500">{camp.best_time}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(camp.id)}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600">
                            Society / Project Name
                          </label>
                          <input
                            value={titleVal}
                            onChange={(ev) =>
                              setEdits((p) => ({
                                ...p,
                                [camp.id]: { ...p[camp.id], property_title: ev.target.value },
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600">
                            Poster Headline
                          </label>
                          <input
                            value={headVal}
                            onChange={(ev) =>
                              setEdits((p) => ({
                                ...p,
                                [camp.id]: { ...p[camp.id], headline: ev.target.value },
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600">
                            Subheadline
                          </label>
                          <input
                            value={subVal}
                            onChange={(ev) =>
                              setEdits((p) => ({
                                ...p,
                                [camp.id]: { ...p[camp.id], subheadline: ev.target.value },
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600">
                            Call-to-Action Button Text
                          </label>
                          <input
                            value={ctaVal}
                            onChange={(ev) =>
                              setEdits((p) => ({
                                ...p,
                                [camp.id]: { ...p[camp.id], cta: ev.target.value },
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busyId === camp.id}
                        onClick={() => handleAction(camp, "re_render")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Update Poster Preview With My Edits
                      </button>

                      <div>
                        <label className="text-xs font-semibold text-slate-600">
                          Instagram Caption
                        </label>
                        <textarea
                          rows={3}
                          value={capVal}
                          onChange={(ev) =>
                            setEdits((p) => ({
                              ...p,
                              [camp.id]: { ...p[camp.id], caption: ev.target.value },
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-sm text-slate-800"
                        />
                        <p className="mt-1 text-xs text-emerald-700">{camp.hashtags}</p>
                      </div>

                      {scenes.length > 0 && (
                        <div className="rounded-xl bg-emerald-50/70 p-3 space-y-1.5 border border-emerald-100">
                          <p className="text-xs font-semibold text-emerald-900">
                            Reel Storyboard ({camp.audio_vibe})
                          </p>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {scenes.map((s) => (
                              <div
                                key={s.sceneNumber}
                                className="rounded-lg border border-emerald-100 bg-white p-2 text-xs"
                              >
                                <span className="font-semibold text-emerald-700">
                                  {s.durationSec}:
                                </span>{" "}
                                <span className="text-slate-700">{s.overlayText}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-100 pt-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="datetime-local"
                          value={scheduleInputs[camp.id] || ""}
                          onChange={(ev) =>
                            setScheduleInputs((prev) => ({ ...prev, [camp.id]: ev.target.value }))
                          }
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700"
                        />
                        <button
                          type="button"
                          disabled={busyId === camp.id}
                          onClick={() => handleAction(camp, "approve_schedule")}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                        >
                          <Clock className="h-3.5 w-3.5" /> Approve & Schedule
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === camp.id}
                          onClick={() => handleAction(camp, "reject")}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5 text-rose-500" /> Reject
                        </button>
                        <button
                          type="button"
                          disabled={busyId === camp.id}
                          onClick={() => handleAction(camp, "approve_publish")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shadow-xs cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {busyId === camp.id ? "Uploading..." : "Approve & Auto-Upload Now"}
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

      {/* Section 3: Scheduled, Failed & Published History WITH Visual Thumbnails */}
      {queueOrPublished.length > 0 && (
        <div className="rounded-2xl border border-emerald-100 bg-white overflow-hidden">
          <div className="border-b border-emerald-100 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              3. Scheduled, Failed & Published Instagram History
            </h2>
            <div className="flex items-center gap-3">
              <button
                onClick={syncLiveInsights}
                disabled={syncingInsights}
                className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${syncingInsights ? "animate-spin" : ""}`} />
                {syncingInsights ? "Syncing IG Metrics..." : "Sync Live IG Metrics"}
              </button>
              <button
                onClick={onRefresh}
                className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" /> Check Scheduled Queue
              </button>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {queueOrPublished.map((c) => {
              const previewThumb =
                c.media_url.startsWith("/api/media/") || c.media_url.endsWith(".png") || c.media_url.endsWith(".jpg")
                  ? c.media_url
                  : c.bg_image_url ||
                    (c.property_type === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg");

              return (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-sm">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Visual Thumbnail / Video Preview */}
                    {c.content_type === "reel" && c.video_url?.endsWith(".mp4") ? (
                      <video
                        src={c.video_url}
                        poster={previewThumb}
                        controls
                        className="h-16 w-12 rounded-lg border border-emerald-200 bg-black object-cover shrink-0"
                      />
                    ) : (
                      <img
                        src={previewThumb}
                        alt={c.property_title}
                        className="h-14 w-14 rounded-lg border border-emerald-200 object-cover shrink-0"
                      />
                    )}

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {c.status === "published" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" /> Published ({c.publish_mode?.toUpperCase()})
                          </span>
                        )}
                        {c.status === "approved" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                            <Clock className="h-3 w-3" /> Scheduled
                          </span>
                        )}
                        {c.status === "failed" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                            <AlertTriangle className="h-3 w-3" /> Upload Failed
                          </span>
                        )}
                        {c.status === "rejected" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            <XCircle className="h-3 w-3" /> Rejected
                          </span>
                        )}
                        <span className="font-semibold text-slate-900 truncate">
                          [{c.content_type.toUpperCase()}] {c.property_title} — {c.headline}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 break-words">
                        {c.status === "published"
                          ? `IG Media ID: ${c.ig_media_id}${
                              c.publish_mode === "live"
                                ? ` • Reach: ${c.ig_reach || 0} • Likes: ${c.ig_likes || 0} • Comments: ${c.ig_comments || 0}`
                                : ""
                            }`
                          : c.status === "approved"
                          ? `Scheduled for ${c.scheduled_at ? new Date(c.scheduled_at).toLocaleString() : "soon"}`
                          : c.status === "failed"
                          ? c.error_message || "Upload failed — click Retry to convert & upload."
                          : "Rejected by user"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {c.status === "published" && c.ig_permalink && (
                      <a
                        href={c.ig_permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        View on IG <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {(c.status === "approved" || c.status === "failed") && (
                      <button
                        disabled={busyId === c.id}
                        onClick={() => handleAction(c, "approve_publish")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <RefreshCw className={`h-3 w-3 ${busyId === c.id ? "animate-spin" : ""}`} />
                        {busyId === c.id ? "Retrying..." : c.status === "failed" ? "Retry Upload" : "Upload Now"}
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(c.id)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
