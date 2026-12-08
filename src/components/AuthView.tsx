"use client";

import { useState } from "react";
import { Building2, CheckCircle2, Lock, Mail, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import type { AuthUser } from "@/types/cmo";

interface AuthViewProps {
  onSuccess: (user: AuthUser) => void;
}

export function AuthView({ onSuccess }: AuthViewProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({ email, password }),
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
    <div className="min-h-screen bg-[#07080b] text-stone-100 flex flex-col">
      {/* Top Architectural Hero Banner */}
      <div
        className="relative w-full bg-cover bg-center border-b border-white/10"
        style={{ backgroundImage: "url('/images/flat-modern.jpg')" }}
      >
        <div className="bg-gradient-to-b from-[#07080b]/70 via-[#07080b]/55 to-[#07080b] px-6 py-12 sm:py-16">
          <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-4 pb-10">
            <div className="inline-flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center border border-[#d4bf6b]/50 bg-black/50 text-[#d4bf6b]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold tracking-[0.18em] uppercase text-white">
                  Vivek Enterprises
                </p>
                <p className="text-[10px] tracking-[0.2em] uppercase text-[#d4bf6b]">
                  Flats &amp; NA Villa Plots
                </p>
              </div>
            </div>
            <span className="border border-white/25 bg-black/40 px-3.5 py-1.5 text-[11px] font-semibold tracking-widest uppercase text-stone-200 backdrop-blur">
              Real Estate Marketing Portal
            </span>
          </div>

          <div className="mx-auto max-w-4xl text-center pb-12">
            <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-stone-300">
              Choice Around Pune • Residential Flats &amp; Plots
            </p>
            <h1 className="mt-3 text-4xl sm:text-6xl font-extrabold tracking-[0.16em] uppercase text-white">
              Real Estate
            </h1>
            <p className="mt-3 max-w-xl mx-auto text-xs sm:text-sm text-stone-300">
              Official marketing &amp; sales prediction workspace for Vivek Enterprises — Instagram
              Content Studio, Live Account Tracking, PDF Knowledge AI &amp; 3/6/9-Month Forecasting.
            </p>
          </div>
        </div>
      </div>

      {/* Overlapping Architectural Mission + Sign-In Card */}
      <div className="relative z-10 -mt-12 mx-auto w-full max-w-5xl px-4 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 border border-white/15 bg-[#141518] shadow-2xl">
          {/* Left Mission & Interior Split */}
          <div className="lg:col-span-6 bg-[#21201f] p-7 sm:p-9 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
            <div className="space-y-4">
              <p className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#d4bf6b]">
                Our Mission Is Design &amp; Develop
              </p>
              <h2 className="text-2xl font-extrabold tracking-wide uppercase text-white leading-snug">
                Modern Homes &amp; Clear-Title Plots
              </h2>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Vivek Enterprises crafts RERA-registered residences and 7/12 clear-title NA plots
                across Pune. Sign in to launch Instagram campaigns, inspect live metrics, and manage
                upcoming project forecasts.
              </p>
            </div>

            <div className="mt-6 space-y-4">
              <div className="overflow-hidden border border-white/15">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/flat-interior.jpg"
                  alt="Vivek Enterprises Residence Interior"
                  className="h-44 w-full object-cover"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-stone-300 pt-1">
                <p className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  Content Studio
                </p>
                <p className="flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-[#d4bf6b] shrink-0" />
                  3/6/9M Forecast
                </p>
                <p className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  PDF RAG AI
                </p>
              </div>
            </div>
          </div>

          {/* Right Clean Sign-In Panel */}
          <div className="lg:col-span-6 bg-[#141518] p-7 sm:p-10 flex flex-col justify-center">
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-emerald-400 mb-2">
              Workspace Access
            </p>
            <h2 className="text-2xl font-extrabold tracking-wide uppercase text-white">
              Sign In To Continue
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-stone-400">
              Enter your Vivek Enterprises credentials to open the dashboard.
            </p>

            {error && (
              <div className="mt-4 border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-300">
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="h-4 w-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    required
                    className="w-full rounded-none border border-white/20 bg-[#0b0c0f] text-white placeholder-stone-500 pl-10 pr-3.5 py-2.5 text-sm focus:border-[#d4bf6b] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-300">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="h-4 w-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    minLength={6}
                    required
                    className="w-full rounded-none border border-white/20 bg-[#0b0c0f] text-white placeholder-stone-500 pl-10 pr-3.5 py-2.5 text-sm focus:border-[#d4bf6b] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#1f8a4c] bg-[#1f8a4c]/25 px-5 py-3 text-xs font-bold tracking-[0.16em] uppercase text-emerald-300 hover:bg-[#1f8a4c]/40 disabled:opacity-60 transition cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {loading ? "Signing in..." : "Sign In To Workspace"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
