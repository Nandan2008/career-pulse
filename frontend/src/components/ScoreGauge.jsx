import React from "react"
import { Trophy, Award, AlertTriangle, XCircle, ShieldCheck, Cpu, Zap, Brain, Sparkles } from "lucide-react"

export default function ScoreGauge({ score, verdict, tfidfScore, semanticScore, atsScore, coverageRatio }) {
  const normalizedScore = Math.min(100, Math.max(0, Math.round(score || 0)))
  
  const radius = 72
  const strokeWidth = 11
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (normalizedScore / 100) * circumference

  let gradStart = "#10b981"
  let gradEnd = "#06b6d4"
  let glowColor = "rgba(16, 185, 129, 0.4)"
  let badgeColor = "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 shadow-emerald-500/10"
  let VerdictIcon = Trophy
  let matchTier = "Strong Candidate Fit"

  if (verdict === "Not enough information to score this pair") {
    gradStart = "#f59e0b"
    gradEnd = "#ea580c"
    glowColor = "rgba(245, 158, 11, 0.4)"
    badgeColor = "bg-amber-500/15 text-amber-300 border-amber-500/30 shadow-amber-500/10"
    VerdictIcon = AlertTriangle
    matchTier = "Insufficient Data"
  } else if (normalizedScore >= 75) {
    gradStart = "#10b981"
    gradEnd = "#06b6d4"
    glowColor = "rgba(16, 185, 129, 0.45)"
    badgeColor = "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 shadow-emerald-500/10"
    VerdictIcon = Trophy
    matchTier = "High Match Profile"
  } else if (normalizedScore >= 50) {
    gradStart = "#6366f1"
    gradEnd = "#a855f7"
    glowColor = "rgba(99, 102, 241, 0.45)"
    badgeColor = "bg-indigo-500/15 text-indigo-300 border-indigo-500/30 shadow-indigo-500/10"
    VerdictIcon = Award
    matchTier = "Moderate Match Profile"
  } else if (normalizedScore >= 30) {
    gradStart = "#f59e0b"
    gradEnd = "#f97316"
    glowColor = "rgba(245, 158, 11, 0.45)"
    badgeColor = "bg-amber-500/15 text-amber-300 border-amber-500/30 shadow-amber-500/10"
    VerdictIcon = AlertTriangle
    matchTier = "Partial Match Profile"
  } else {
    gradStart = "#f43f5e"
    gradEnd = "#e11d48"
    glowColor = "rgba(244, 63, 94, 0.45)"
    badgeColor = "bg-rose-500/15 text-rose-300 border-rose-500/30 shadow-rose-500/10"
    VerdictIcon = XCircle
    matchTier = "Low Alignment Profile"
  }

  return (
    <div className="flex flex-col items-center w-full">
      {/* SVG Radial Meter with Glowing Gradient */}
      <div className="relative w-48 h-48 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 170 170">
          <defs>
            <linearGradient id="scoreGaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradStart} />
              <stop offset="100%" stopColor={gradEnd} />
            </linearGradient>
            <filter id="gaugeGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor={glowColor} />
            </filter>
          </defs>

          {/* Background Track */}
          <circle
            cx="85"
            cy="85"
            r={radius}
            fill="transparent"
            stroke="rgba(255, 255, 255, 0.05)"
            strokeWidth={strokeWidth}
          />

          {/* Animated Value Arc */}
          <circle
            cx="85"
            cy="85"
            r={radius}
            fill="transparent"
            stroke="url(#scoreGaugeGrad)"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            filter="url(#gaugeGlow)"
            className="transition-all duration-1000 ease-out"
          />
        </svg>

        {/* Center Content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <div className="flex items-baseline">
            <span className="text-5xl font-black tracking-tight text-white drop-shadow-md">
              {normalizedScore}
            </span>
            <span className="text-xl font-extrabold text-indigo-300 ml-0.5">%</span>
          </div>
          <span className="text-[10px] uppercase tracking-widest font-black text-slate-400 mt-1 flex items-center gap-1">
            <Sparkles size={10} className="text-indigo-400" />
            Fit Score
          </span>
        </div>
      </div>

      {/* Match Verdict Pill */}
      <div className={`mt-3 px-4 py-1.5 rounded-full border text-xs font-bold flex items-center gap-2 shadow-lg backdrop-blur-md ${badgeColor}`}>
        <VerdictIcon size={14} className="shrink-0" />
        <span>{verdict || matchTier}</span>
      </div>

      {/* 4 Multi-Engine Sub-Scores Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-6 w-full">
        {/* Metric 1: Skill Coverage */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] hover:border-indigo-500/30 transition-all text-left">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium mb-1.5">
            <span className="truncate">Skill Coverage</span>
            <Zap size={13} className="text-indigo-400" />
          </div>
          <div className="text-lg font-black text-white">{coverageRatio ?? 0}%</div>
          <div className="w-full bg-white/[0.07] h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-500 to-cyan-400 h-full rounded-full transition-all duration-1000"
              style={{ width: `${Math.min(100, coverageRatio || 0)}%` }}
            />
          </div>
        </div>

        {/* Metric 2: Semantic Fit */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] hover:border-purple-500/30 transition-all text-left">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium mb-1.5">
            <span className="truncate">Semantic Fit</span>
            <Brain size={13} className="text-purple-400" />
          </div>
          <div className="text-lg font-black text-white">{semanticScore ?? 0}%</div>
          <div className="w-full bg-white/[0.07] h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-purple-500 to-indigo-500 h-full rounded-full transition-all duration-1000"
              style={{ width: `${Math.min(100, semanticScore || 0)}%` }}
            />
          </div>
        </div>

        {/* Metric 3: ATS Readability */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] hover:border-emerald-500/30 transition-all text-left">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium mb-1.5">
            <span className="truncate">ATS Readability</span>
            <ShieldCheck size={13} className="text-emerald-400" />
          </div>
          <div className="text-lg font-black text-white">{atsScore ?? 90}%</div>
          <div className="w-full bg-white/[0.07] h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-1000"
              style={{ width: `${Math.min(100, atsScore ?? 90)}%` }}
            />
          </div>
        </div>

        {/* Metric 4: Keyword Overlap */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] hover:border-cyan-500/30 transition-all text-left">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium mb-1.5">
            <span className="truncate">Keyword Match</span>
            <Cpu size={13} className="text-cyan-400" />
          </div>
          <div className="text-lg font-black text-white">{tfidfScore ?? 0}%</div>
          <div className="w-full bg-white/[0.07] h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full rounded-full transition-all duration-1000"
              style={{ width: `${Math.min(100, tfidfScore || 0)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
