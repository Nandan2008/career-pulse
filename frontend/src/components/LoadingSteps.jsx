import React, { useState, useEffect } from "react"
import { FileText, Cpu, Brain, CheckCircle2, Loader2, Sparkles, ShieldCheck } from "lucide-react"

const PIPELINE_STAGES = [
  { id: 1, label: "Document structure parsed & verified", desc: "PDF / DOCX text stream extraction", icon: FileText },
  { id: 2, label: "Technical skills & entities identified", desc: "spaCy NLP & vocabulary matcher", icon: Cpu },
  { id: 3, label: "ATS layout & document integrity audited", desc: "Formatting, tables & visibility check", icon: ShieldCheck },
  { id: 4, label: "Evaluating semantic match & TF-IDF vectors", desc: "Sentence-Transformers embeddings", icon: Brain },
  { id: 5, label: "Generating explainable recommendations", desc: "Career Coach strategy synthesis", icon: Sparkles }
]

export default function LoadingSteps() {
  const [activeStage, setActiveStage] = useState(1)

  useEffect(() => {
    const t1 = setTimeout(() => setActiveStage(2), 550)
    const t2 = setTimeout(() => setActiveStage(3), 1200)
    const t3 = setTimeout(() => setActiveStage(4), 1900)
    const t4 = setTimeout(() => setActiveStage(5), 2600)

    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
      clearTimeout(t4)
    }
  }, [])

  return (
    <div className="w-full max-w-lg mx-auto p-6 rounded-2xl bg-[#0b0f19]/90 border border-white/[0.08] shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200">
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400">
            <Loader2 className="w-4 h-4 animate-spin" />
          </div>
          <div>
            <h3 className="font-semibold text-white text-sm">Evaluating Resume Alignment</h3>
            <p className="text-[11px] text-slate-400">Processing against target role expectations</p>
          </div>
        </div>
        <span className="text-[11px] font-mono text-indigo-300 font-semibold px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20">
          Step {Math.min(5, activeStage)} of 5
        </span>
      </div>

      <div className="space-y-2.5">
        {PIPELINE_STAGES.map((stage) => {
          const isDone = activeStage > stage.id
          const isCurrent = activeStage === stage.id
          const isUpcoming = activeStage < stage.id

          return (
            <div
              key={stage.id}
              className={`flex items-start gap-3 p-3 rounded-xl text-xs transition-all duration-300 ${
                isDone
                  ? "bg-emerald-500/[0.06] border border-emerald-500/20 text-slate-200"
                  : isCurrent
                  ? "bg-indigo-600/[0.12] border border-indigo-500/35 text-white"
                  : "bg-white/[0.02] border border-white/[0.03] text-slate-500"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 text-xs transition-colors ${
                  isDone
                    ? "bg-emerald-500/20 text-emerald-400"
                    : isCurrent
                    ? "bg-indigo-500/30 text-indigo-300"
                    : "bg-white/[0.04] text-slate-600"
                }`}
              >
                {isDone ? (
                  <CheckCircle2 size={13} className="text-emerald-400" />
                ) : isCurrent ? (
                  <Loader2 size={12} className="animate-spin text-indigo-400" />
                ) : (
                  <span className="text-[10px] font-mono">{stage.id}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-xs leading-snug">{stage.label}</div>
                <div className={`text-[10px] truncate mt-0.5 ${isCurrent ? "text-indigo-300/80" : "text-slate-500"}`}>
                  {stage.desc}
                </div>
              </div>
              {isDone && (
                <span className="text-[10px] text-emerald-400/90 font-mono shrink-0">Done</span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
