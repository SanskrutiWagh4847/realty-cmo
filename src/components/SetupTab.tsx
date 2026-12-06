"use client";

import { useState } from "react";
import { CheckCircle2, Database, KeyRound, Plus, Trash2 } from "lucide-react";
import type { PropertyItem, SettingsData } from "@/types/cmo";

interface SetupTabProps {
  properties: PropertyItem[];
  settingsData: SettingsData | null;
  onRefresh: () => void;
}

export function SetupTab({ properties, settingsData, onRefresh }: SetupTabProps) {
  const [bizName, setBizName] = useState(settingsData?.settings.business_name || "");
  const [city, setCity] = useState(settingsData?.settings.city || "");
  const [igHandle, setIgHandle] = useState(settingsData?.settings.instagram_handle || "");
  const [whatsapp, setWhatsapp] = useState(settingsData?.settings.whatsapp_number || "");
  const [savedMsg, setSavedMsg] = useState("");

  // Local API Key & Meta Connection inputs (saved directly into local .env.local)
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [metaIgUserId, setMetaIgUserId] = useState("");
  const [metaAccessToken, setMetaAccessToken] = useState("");
  const [publicBaseUrl, setPublicBaseUrl] = useState("");
  const [keySavedMsg, setKeySavedMsg] = useState("");

  const [title, setTitle] = useState("");
  const [pType, setPType] = useState<"flat" | "plot">("flat");
  const [location, setLocation] = useState("");
  const [area, setArea] = useState("1200");
  const [price, setPrice] = useState("65");
  const [highlights, setHighlights] = useState("");

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        business_name: bizName,
        city,
        instagram_handle: igHandle,
        whatsapp_number: whatsapp,
      }),
    });
    setSavedMsg("Business profile saved.");
    onRefresh();
  }

  async function saveApiKeys(e: React.FormEvent) {
    e.preventDefault();
    setKeySavedMsg("");
    const payload: Record<string, unknown> = {};
    if (geminiApiKey.trim()) payload.geminiApiKey = geminiApiKey.trim();
    if (metaIgUserId.trim()) payload.metaIgUserId = metaIgUserId.trim();
    if (metaAccessToken.trim()) payload.metaAccessToken = metaAccessToken.trim();
    if (publicBaseUrl.trim()) payload.publicBaseUrl = publicBaseUrl.trim();
    if (metaIgUserId.trim() && metaAccessToken.trim()) {
      payload.instagramDemoMode = false;
    }

    await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setGeminiApiKey("");
    setMetaAccessToken("");
    setKeySavedMsg("Saved securely to local .env.local and activated immediately!");
    onRefresh();
  }

  async function addProperty(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !location.trim()) return;
    await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        property_type: pType,
        location,
        area_sqft: Number(area),
        price_lakhs: Number(price),
        highlights,
      }),
    });
    setTitle("");
    setLocation("");
    setHighlights("");
    onRefresh();
  }

  async function deleteProperty(id: number) {
    await fetch(`/api/properties?id=${id}`, { method: "DELETE" });
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Setup, API Keys & Inventory</h1>
        <p className="text-sm text-slate-500">
          Connect your Gemini API Key & Meta Instagram credentials locally, and manage your Flats & Plots catalog.
        </p>
      </div>

      {/* Live Integration Status */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-emerald-200 bg-white p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Database className="h-4 w-4 text-emerald-600" /> Database Support
          </div>
          <p className="mt-1 text-xs text-emerald-700 font-semibold inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> {settingsData?.integrations.database || "SQLite Active"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Active locally. For cloud deployment (Vercel/Render), connect PostgreSQL (Neon/Supabase).
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-white p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="h-4 w-4 text-emerald-600" /> Gemini API Key
          </div>
          <p className="mt-1 text-xs font-semibold text-emerald-700">
            {settingsData?.integrations.geminiConfigured
              ? `Connected (${settingsData.integrations.geminiKeyMasked || "Active"})`
              : "Not Set — Local Template Mode"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Paste your key below (never share secret keys in chat).
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-white p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="h-4 w-4 text-teal-600" /> Meta Developer / IG Upload
          </div>
          <p className="mt-1 text-xs font-semibold text-slate-700">
            {settingsData?.integrations.meta.configured
              ? "Live Instagram Graph API Active"
              : "Sandbox Mode Active"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {settingsData?.integrations.meta.reason || "Ready for automatic posting."}
          </p>
        </div>
      </div>

      {/* Secure Local API Key Configuration */}
      <form onSubmit={saveApiKeys} className="rounded-2xl border border-emerald-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Connect Gemini API & Meta Instagram Credentials (Saved Locally)
            </h2>
            <p className="text-xs text-slate-500">
              Writes directly to your local <code>.env.local</code> file on your PC.
            </p>
          </div>
          {keySavedMsg && (
            <span className="text-xs font-semibold text-emerald-700">{keySavedMsg}</span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-600">
              Google Gemini API Key (from aistudio.google.com)
            </label>
            <input
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder={
                settingsData?.integrations.geminiConfigured
                  ? "Already configured — enter new key to replace"
                  : "AIza..."
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600">
              Public HTTPS Base URL (ngrok or deployed domain)
            </label>
            <input
              value={publicBaseUrl}
              onChange={(e) => setPublicBaseUrl(e.target.value)}
              placeholder="https://your-url.ngrok-free.app"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600">
              Meta Instagram Business User ID
            </label>
            <input
              value={metaIgUserId}
              onChange={(e) => setMetaIgUserId(e.target.value)}
              placeholder="178414..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600">
              Meta Long-Lived Access Token
            </label>
            <input
              type="password"
              value={metaAccessToken}
              onChange={(e) => setMetaAccessToken(e.target.value)}
              placeholder="EAA..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer"
        >
          Save Keys Locally & Activate
        </button>
      </form>

      {/* Business Profile */}
      <form onSubmit={saveProfile} className="rounded-2xl border border-emerald-100 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Business Profile</h2>
          {savedMsg && <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            value={bizName}
            onChange={(e) => setBizName(e.target.value)}
            placeholder="Business Name"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={igHandle}
            onChange={(e) => setIgHandle(e.target.value)}
            placeholder="@instagram_handle"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="WhatsApp Number"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
        >
          Save Profile
        </button>
      </form>

      {/* Flats & Plots Inventory */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Flats & Plots Inventory</h2>

        <form onSubmit={addProperty} className="grid grid-cols-1 gap-3 sm:grid-cols-6">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Society / Project Title"
            className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <select
            value={pType}
            onChange={(e) => setPType(e.target.value as "flat" | "plot")}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="flat">Flat</option>
            <option value="plot">Plot</option>
          </select>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <input
            type="number"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="Sq.ft"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Price (Lakhs)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={highlights}
            onChange={(e) => setHighlights(e.target.value)}
            placeholder="Key highlights (e.g. RERA Approved, Corner Plot, Clubhouse)"
            className="sm:col-span-5 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-600 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {properties.map((p) => (
            <div key={p.id} className="flex items-center justify-between py-3 text-sm gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={
                    p.image_url ||
                    (p.property_type === "plot" ? "/images/plot-modern.jpg" : "/images/flat-modern.jpg")
                  }
                  alt={p.title}
                  className="h-11 w-14 rounded-lg object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0">
                  <span
                    className={`mr-2 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      p.property_type === "flat"
                        ? "bg-slate-900 text-white"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {p.property_type.toUpperCase()}
                  </span>
                  <span className="font-semibold text-slate-900">{p.title}</span>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {p.location} • {p.area_sqft} sq.ft • ₹{p.price_lakhs}L
                  </p>
                </div>
              </div>
              <button
                onClick={() => deleteProperty(p.id)}
                className="text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
