"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  Camera,
  CheckCircle2,
  Database,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { PropertyItem, SettingsData } from "@/types/cmo";

interface SetupTabProps {
  properties: PropertyItem[];
  settingsData: SettingsData | null;
  onRefresh: () => void;
}

export function SetupTab({ properties, settingsData, onRefresh }: SetupTabProps) {
  const [bizName, setBizName] = useState(
    settingsData?.settings.business_name || "Vivek Enterprises"
  );
  const [city, setCity] = useState(settingsData?.settings.city || "Pune");
  const [igHandle, setIgHandle] = useState(
    settingsData?.settings.instagram_handle || "@vivek_enterprises28"
  );
  const [targetAudience, setTargetAudience] = useState(
    settingsData?.settings.target_audience ||
      "First-time flat buyers, IT professionals & weekend plot investors"
  );
  const [savedMsg, setSavedMsg] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [title, setTitle] = useState("");
  const [pType, setPType] = useState<"flat" | "plot">("flat");
  const [location, setLocation] = useState("");
  const [area, setArea] = useState("1200");
  const [price, setPrice] = useState("65");
  const [highlights, setHighlights] = useState("");
  const [addingProp, setAddingProp] = useState(false);

  useEffect(() => {
    if (!settingsData?.settings) return;
    setBizName(settingsData.settings.business_name || "Vivek Enterprises");
    setCity(settingsData.settings.city || "Pune");
    setIgHandle(settingsData.settings.instagram_handle || "@vivek_enterprises28");
    setTargetAudience(settingsData.settings.target_audience || "");
  }, [settingsData]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({
          business_name: bizName,
          city,
          instagram_handle: igHandle,
          target_audience: targetAudience,
        }),
      });
      if (res.ok) {
        setSavedMsg("Profile updated!");
        onRefresh();
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function addProperty(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !location.trim()) return;
    setAddingProp(true);
    try {
      await fetch("/api/properties", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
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
    } finally {
      setAddingProp(false);
    }
  }

  async function deleteProperty(id: number) {
    await fetch(`/api/properties?id=${id}`, {
      method: "DELETE",
      headers: { "ngrok-skip-browser-warning": "true" },
    });
    onRefresh();
  }

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Company &amp; Properties
          </h1>
          <p className="text-sm text-slate-500">
            Update Vivek Enterprises details and manage your Flats &amp; Plots listings.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          Workspace Ready
        </span>
      </div>

      {/* Clear Status Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card-modern p-5 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f3f1ea] text-[#5c4f24]">
              <Database className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-500">Data Storage</p>
              <p className="text-sm font-bold text-zinc-900 truncate">Cloud Synced</p>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-zinc-500 leading-relaxed">
            Saves all properties, sales history, posts, and uploaded PDFs safely.
          </p>
        </div>

        <div className="card-modern p-5 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#edf7f1] text-[#1f6e43]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-500">AI Assistant</p>
              <p className="text-sm font-bold text-zinc-900 truncate">
                {settingsData?.integrations.geminiConfigured ? "Active & Ready" : "Standard Mode"}
              </p>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-zinc-500 leading-relaxed">
            Writes marketing plans, summarizes uploaded PDFs, and answers buyer questions.
          </p>
        </div>

        <div className="card-modern p-5 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1f2022] text-white">
              <Camera className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-500">Instagram Account</p>
              <p
                className={`text-sm font-bold truncate ${
                  settingsData?.integrations.meta.configured
                    ? "text-[#1f6e43]"
                    : "text-amber-700"
                }`}
              >
                {settingsData?.integrations.meta.configured
                  ? `Connected (${igHandle})`
                  : "Preview Mode"}
              </p>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-zinc-500 leading-relaxed">
            {settingsData?.integrations.meta.configured
              ? "Ready to publish posts & reels and track live insights."
              : "Open via your ngrok HTTPS link to publish live from your PC."}
          </p>
        </div>
      </div>

      {/* Business Profile (No phone/WhatsApp number) */}
      <form onSubmit={saveProfile} className="card-modern p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f3f1ea] text-[#5c4f24]">
              <Building2 className="h-4 w-4" />
            </div>
            <h2 className="text-base font-bold text-zinc-900">Vivek Enterprises Profile</h2>
          </div>
          {savedMsg && (
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-semibold text-emerald-700">
              {savedMsg}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div>
            <label className="text-xs font-semibold text-slate-600">Company Name</label>
            <input
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder="Vivek Enterprises"
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">City</label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Pune"
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Instagram Handle</label>
            <input
              value={igHandle}
              onChange={(e) => setIgHandle(e.target.value)}
              placeholder="@vivek_enterprises28"
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="text-xs font-semibold text-slate-600">Target Buyers</label>
            <input
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="First-time flat buyers, IT professionals & weekend plot investors"
              className="mt-1 w-full input-dark px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="rounded-xl bg-[#1f2022] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#313336] disabled:opacity-60 transition cursor-pointer"
        >
          {savingProfile ? "Saving..." : "Save Profile"}
        </button>
      </form>

      {/* Flats & Plots Inventory */}
      <div className="card-modern p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Flats &amp; Plots Portfolio ({properties.length})
          </h2>
          <span className="text-xs text-slate-500">
            Used automatically in Content Studio &amp; AI answers
          </span>
        </div>

        <form onSubmit={addProperty} className="grid grid-cols-1 gap-3 sm:grid-cols-6">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Society / Project Name"
            className="sm:col-span-2 input-dark px-3 py-2 text-sm"
            required
          />
          <select
            value={pType}
            onChange={(e) => setPType(e.target.value as "flat" | "plot")}
            className="input-dark px-3 py-2 text-sm"
          >
            <option value="flat">Flat</option>
            <option value="plot">Plot</option>
          </select>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location"
            className="input-dark px-3 py-2 text-sm"
            required
          />
          <input
            type="number"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="Sq.ft"
            className="input-dark px-3 py-2 text-sm"
          />
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Price (Lakhs)"
            className="input-dark px-3 py-2 text-sm"
          />
          <input
            value={highlights}
            onChange={(e) => setHighlights(e.target.value)}
            placeholder="Key highlights (e.g. RERA Approved, Corner Plot, Clubhouse)"
            className="sm:col-span-5 input-dark px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={addingProp}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#1f6e43] px-3 py-2 text-sm font-semibold text-white hover:bg-[#195936] disabled:opacity-60 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </form>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {properties.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#e6e3dc] bg-[#faf9f6] p-3 hover:border-[#1f6e43] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    p.image_url ||
                    (p.property_type === "plot"
                      ? "/images/plot-modern.jpg"
                      : "/images/flat-modern.jpg")
                  }
                  alt={p.title}
                  className="h-14 w-16 rounded-xl object-cover border border-zinc-200 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        p.property_type === "flat"
                          ? "bg-[#f3f1ea] text-[#5c4f24]"
                          : "bg-[#edf7f1] text-[#1f6e43]"
                      }`}
                    >
                      {p.property_type}
                    </span>
                    <span className="font-bold text-sm text-zinc-900 truncate">{p.title}</span>
                  </div>
                  <p className="text-xs text-zinc-500 truncate mt-0.5">
                    {p.location} • {p.area_sqft} sq.ft •{" "}
                    <strong className="text-[#1f6e43]">₹{p.price_lakhs}L</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => deleteProperty(p.id)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer shrink-0 transition"
                title="Remove property"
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
