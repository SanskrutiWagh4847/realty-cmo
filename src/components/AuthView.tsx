"use client";

import { useState } from "react";
import { Building2, CheckCircle2, Lock, Mail, Sparkles, User } from "lucide-react";
import type { AuthUser } from "@/types/cmo";

interface AuthViewProps {
  onSuccess: (user: AuthUser) => void;
}

export function AuthView({ onSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [includeSampleData, setIncludeSampleData] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { fullName, businessName, email, password, includeSampleData };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
      } else if (data.user) {
        onSuccess(data.user);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        {/* Left Brand Showcase */}
        <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 p-7 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400 text-emerald-950 shadow">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-base font-bold tracking-tight">RealtyCMO</p>
                <p className="text-xs text-emerald-200">AI Marketing Officer • Flats & Plots</p>
              </div>
            </div>

            <h1 className="text-2xl font-bold leading-snug pt-2">
              Real-Time Real Estate Marketing & Instagram Auto-Pilot
            </h1>
            <p className="text-sm text-emerald-100/90">
              Create custom Society Posts & MP4 Reels, approve before publishing, track live IG reach & sales predictions, and chat with a secure AI CMO.
            </p>
          </div>

          <div className="relative z-10 space-y-3 pt-6">
            <div className="grid grid-cols-2 gap-2">
              <img
                src="/images/flat-modern.jpg"
                alt="Flats"
                className="h-24 w-full rounded-xl object-cover border border-emerald-400/30"
              />
              <img
                src="/images/plot-modern.jpg"
                alt="Plots"
                className="h-24 w-full rounded-xl object-cover border border-emerald-400/30"
              />
            </div>

            <div className="space-y-1.5 text-xs text-emerald-100">
              <p className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> Auto-upload approved Posts & MP4 Reels
              </p>
              <p className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> Sales + IG Reach multivariate prediction
              </p>
              <p className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> 3-layer document malware scanner
              </p>
            </div>
          </div>
        </div>

        {/* Right Login / Register Form */}
        <div className="lg:col-span-7 p-7 md:p-10 flex flex-col justify-center">
          <div className="inline-flex rounded-xl border border-emerald-200 bg-emerald-50/70 p-1 self-start mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                mode === "login" ? "bg-emerald-500 text-white shadow-xs" : "text-emerald-800"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                mode === "register" ? "bg-emerald-500 text-white shadow-xs" : "text-emerald-800"
              }`}
            >
              Create Client Account
            </button>
          </div>

          <h2 className="text-xl font-bold text-slate-900">
            {mode === "login" ? "Welcome back to RealtyCMO" : "Register your Real Estate Workspace"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {mode === "login"
              ? "Sign in with your account email and password."
              : "First registered account automatically inherits your existing local Flats, Plots & Campaigns."}
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "register" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Your Full Name</label>
                  <div className="relative mt-1">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Aarav Patil"
                      required
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Business / Builder Name</label>
                  <div className="relative mt-1">
                    <Building2 className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Horizon Flats & Plots"
                      required
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-700">Work Email</label>
              <div className="relative mt-1">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Password</label>
              <div className="relative mt-1">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  minLength={6}
                  required
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {mode === "register" && (
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSampleData}
                  onChange={(e) => setIncludeSampleData(e.target.checked)}
                  className="rounded accent-emerald-600"
                />
                Include starter Flats & Plots sample inventory & sales history
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-600 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {loading
                ? "Please wait..."
                : mode === "login"
                ? "Sign In to Dashboard"
                : "Create Account & Enter Dashboard"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
