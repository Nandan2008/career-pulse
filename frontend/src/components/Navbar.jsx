import { useEffect, useState } from "react"
import { Sparkles, RefreshCw, ShieldCheck, Menu, X } from "lucide-react"
import axios from "axios"

export default function Navbar({
  onReset,
  apiBaseUrl,
  mode = "single",
  setMode,
  activeTab = "skills",
  setActiveTab,
  hasResult = false
}) {
  const [backendStatus, setBackendStatus] = useState("checking") // "online", "offline", "checking"
  const [aiEngine, setAiEngine] = useState("")
  const [ocrReady, setOcrReady] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await axios.get(`${apiBaseUrl}/health`, { timeout: 3000 })
        if (res.data && res.data.status === "healthy") {
          setBackendStatus("online")
          setAiEngine(res.data.ai_provider_display || "")
          setOcrReady(Boolean(res.data.open_ocr_ready || res.data.ai_available))
        } else {
          setBackendStatus("offline")
          setOcrReady(false)
        }
      } catch {
        setBackendStatus("offline")
        setOcrReady(false)
      }
    }

    checkHealth()
    const interval = setInterval(checkHealth, 15000)
    return () => clearInterval(interval)
  }, [apiBaseUrl])

  const handleNav = (targetMode, targetTab) => {
    if (setMode && targetMode) {
      setMode(targetMode)
    }
    if (setActiveTab && targetTab) {
      setActiveTab(targetTab)
    }
    setMobileMenuOpen(false)
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.07] bg-[#070a11]/90 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-6">
          <button
            onClick={() => handleNav("single", "skills")}
            className="flex items-center gap-3 group text-left cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/20 via-purple-500/20 to-cyan-500/20 border border-indigo-500/30 text-indigo-400 group-hover:border-indigo-400/60 shadow-lg shadow-indigo-500/10 transition-all">
              <Sparkles className="w-4 h-4 text-indigo-300 group-hover:rotate-12 transition-transform duration-300" />
              <div className="absolute inset-0 rounded-xl bg-indigo-500/10 blur-sm opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base tracking-tight text-white font-sans bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text">
                CareerPulse
              </span>
              <span className="text-[10px] uppercase font-black tracking-widest px-2 py-0.5 rounded-md bg-gradient-to-r from-indigo-500/20 to-purple-500/20 text-indigo-300 border border-indigo-500/30 shadow-sm">
                AI
              </span>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1.5 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            <button
              onClick={() => handleNav("single", "skills")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                mode === "single" && activeTab !== "integrity" && activeTab !== "coach"
                  ? "text-white bg-indigo-600/90 shadow-sm shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
              }`}
            >
              Analyze
            </button>
            <button
              onClick={() => handleNav("batch")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                mode === "batch"
                  ? "text-white bg-purple-600/90 shadow-sm shadow-purple-600/30"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
              }`}
            >
              <span>Batch Screening</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-white/20 text-white font-bold">
                Multi
              </span>
            </button>
            {hasResult && (
              <button
                onClick={() => handleNav("single", "integrity")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === "integrity"
                    ? "text-white bg-white/[0.1] shadow-sm"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
                }`}
              >
                <ShieldCheck size={13} className="text-amber-400" />
                <span>Integrity Audit</span>
              </button>
            )}
          </nav>
        </div>

        {/* Right Side: Status & CTA */}
        <div className="flex items-center gap-3">
          {/* Vision OCR Ready Pill */}
          {backendStatus === "online" && ocrReady && (
            <div
              className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/10 border border-violet-500/25 text-[11px] text-violet-300 font-medium"
              title={`OCR & AI Engine: ${aiEngine || "Ready"}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
              <span>Vision OCR Ready</span>
            </div>
          )}

          {/* Subtle Live System Status Indicator */}
          <div
            className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.06] text-[11px] text-slate-300 cursor-default"
            title={
              backendStatus === "online"
                ? `Connected • ${aiEngine || "FastAPI & Sentence-Transformers"}`
                : backendStatus === "checking"
                ? "Checking server connectivity..."
                : "Backend API offline"
            }
          >
            <span
              className={`w-2 h-2 rounded-full ${
                backendStatus === "online"
                  ? "bg-emerald-400 shadow-sm shadow-emerald-400/80 animate-pulse"
                  : backendStatus === "checking"
                  ? "bg-amber-400"
                  : "bg-rose-500"
              }`}
            />
            <span className="hidden sm:inline font-medium">
              {backendStatus === "online"
                ? "ML Engine Ready"
                : backendStatus === "checking"
                ? "Checking..."
                : "API Offline"}
            </span>
          </div>

          {/* Quick Action: New Analysis */}
          {onReset && (
            <button
              onClick={onReset}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 hover:text-white bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.09] transition-all cursor-pointer active:scale-95 shadow-sm"
            >
              <RefreshCw size={12} className="text-indigo-400" />
              <span>New Analysis</span>
            </button>
          )}

          {/* Mobile Menu Trigger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.05]"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/[0.06] bg-[#090d16] px-4 py-3 space-y-2 text-xs animate-in slide-in-from-top-2">
          <button
            onClick={() => handleNav("single", "skills")}
            className="w-full text-left p-2 rounded-lg text-slate-200 hover:bg-white/[0.05] font-medium"
          >
            Single Resume Analysis
          </button>
          <button
            onClick={() => handleNav("batch")}
            className="w-full text-left p-2 rounded-lg text-slate-200 hover:bg-white/[0.05] font-medium flex items-center justify-between"
          >
            <span>Batch Candidate Screening</span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold">Multi</span>
          </button>
          {hasResult && (
            <button
              onClick={() => handleNav("single", "integrity")}
              className="w-full text-left p-2 rounded-lg text-slate-200 hover:bg-white/[0.05] font-medium"
            >
              Document Integrity Audit
            </button>
          )}
        </div>
      )}
    </header>
  )
}
