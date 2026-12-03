import { useState, useEffect } from "react"
import { X, BookOpen, Loader2, Sparkles } from "lucide-react"
import axios from "axios"

export default function SkillModal({ skill, onClose, apiBaseUrl }) {
  const [loading, setLoading] = useState(true)
  const [resources, setResources] = useState("")
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!skill) return

    let isMounted = true
    const fetchResources = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await axios.get(`${apiBaseUrl}/skill-resources/${encodeURIComponent(skill)}`)
        if (isMounted) {
          if (res.data && res.data.success) {
            setResources(res.data.resources)
          } else {
            setResources(res.data?.resources || "No specific learning modules found for this skill.")
          }
        }
      } catch {
        if (isMounted) {
          setError("Unable to connect to AI advisor. Showing general recommendation.")
          setResources(`1. Official Documentation\n- https://devdocs.io/${encodeURIComponent(skill.toLowerCase())}\n- Complete reference and quickstart guide.\n\n2. FreeCodeCamp & YouTube Tutorials\n- Search "${skill} crash course" for comprehensive video training.`)
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchResources()
    return () => {
      isMounted = false
    }
  }, [skill, apiBaseUrl])

  if (!skill) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-[#0d121f] border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400">
              <BookOpen size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-white text-sm capitalize">{skill}</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 font-semibold border border-amber-500/20">
                  Skill Gap
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Curated free learning path & documentation</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-6 h-6 text-indigo-400 animate-spin mb-3" />
              <p className="text-xs font-medium text-slate-300">Consulting AI Knowledge Base...</p>
              <p className="text-[11px] text-slate-500 mt-1">Retrieving free learning resources for &quot;{skill}&quot;</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-indigo-500/[0.08] border border-indigo-500/20 flex items-start gap-2.5 text-xs text-indigo-200">
                <Sparkles size={15} className="text-indigo-400 shrink-0 mt-0.5" />
                <p>
                  Adding <strong className="text-white capitalize">{skill}</strong> to your profile or project portfolio directly addresses this role requirement.
                </p>
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-300">
                  {error}
                </div>
              )}

              <div className="rounded-xl bg-black/40 p-4 border border-white/[0.04] font-mono text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                {resources}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-white/[0.06] bg-white/[0.02] flex items-center justify-between">
          <span className="text-[11px] text-slate-500">CareerPulse Knowledge Engine</span>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] text-white text-xs font-semibold border border-white/[0.08] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
