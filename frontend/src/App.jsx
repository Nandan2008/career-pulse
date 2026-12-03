import { useState } from "react"
import axios from "axios"
import { useDropzone } from "react-dropzone"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell
} from "recharts"
import {
  FileText,
  Briefcase,
  Brain,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  Layers,
  GraduationCap,
  Mail,
  Phone,
  Building2,
  ArrowRight,
  TrendingUp,
  FileCheck,
  Zap,
  Trash2,
  ShieldCheck,
  FileWarning,
  Info,
  ChevronDown,
  ChevronUp,
  Download,
  Users,
  ShieldAlert,
  FileSearch,
  Search,
  SlidersHorizontal,
  X,
  Scale,
  Eye
} from "lucide-react"

import Navbar from "./components/Navbar"
import ScoreGauge from "./components/ScoreGauge"
import SkillModal from "./components/SkillModal"
import PdfViewerModal from "./components/PdfViewerModal"
import LoadingSteps from "./components/LoadingSteps"

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

export default function App() {
  // Mode: "single" or "batch"
  const [mode, setMode] = useState("single")

  // Single resume state
  const [file, setFile] = useState(null)
  const [jobDesc, setJobDesc] = useState("")
  const [jobTitle, setJobTitle] = useState("")
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [scannedWarning, setScannedWarning] = useState(null)
  const [activeTab, setActiveTab] = useState("skills") // "skills", "integrity", "entities"
  const [selectedSkillForModal, setSelectedSkillForModal] = useState(null)
  const [toastMessage, setToastMessage] = useState("")
  const [showAllMissingSkills, setShowAllMissingSkills] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [pdfPreviewModal, setPdfPreviewModal] = useState(null)
  const [expandedFindings, setExpandedFindings] = useState({})

  // Batch ranking state
  const [batchFiles, setBatchFiles] = useState([])
  const [batchResults, setBatchResults] = useState(null)
  const [batchSearch, setBatchSearch] = useState("")
  const [batchSortBy, setBatchSortBy] = useState("rank") // "rank", "score", "ats", "integrity"
  const [compareList, setCompareList] = useState([])
  const [showCompareModal, setShowCompareModal] = useState(false)

  const toggleFinding = (idx) => {
    setExpandedFindings((prev) => ({ ...prev, [idx]: !prev[idx] }))
  }

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(""), 3500)
  }

  // Single Dropzone (supports PDF and DOCX)
  const { getRootProps: getSingleRootProps, getInputProps: getSingleInputProps, isDragActive: isSingleDragActive } = useDropzone({
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"]
    },
    maxFiles: 1,
    onDrop: (files) => {
      if (files && files.length > 0) {
        setFile(files[0])
        setError("")
        setScannedWarning(null)
        showToast(`Loaded "${files[0].name}"`)
      }
    }
  })

  // Batch Dropzone (multiple PDF / DOCX files)
  const { getRootProps: getBatchRootProps, getInputProps: getBatchInputProps, isDragActive: isBatchDragActive } = useDropzone({
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"]
    },
    multiple: true,
    onDrop: (acceptedFiles) => {
      if (acceptedFiles && acceptedFiles.length > 0) {
        const fileKey = (f) => `${f.name}-${f.size}-${f.lastModified}`
        let addedCount = 0
        setBatchFiles((prev) => {
          const existingKeys = new Set(prev.map(fileKey))
          const newOnes = acceptedFiles.filter((f) => !existingKeys.has(fileKey(f)))
          const merged = [...prev, ...newOnes].slice(0, 30)
          addedCount = merged.length - prev.length
          return merged
        })
        setError("")
        setScannedWarning(null)
        showToast(addedCount > 0 ? `Added ${addedCount} resume(s)` : "Maximum 30 resumes or duplicates skipped")
      }
    }
  })

  const removeBatchFile = (indexToRemove) => {
    setBatchFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove))
  }

  const handleReset = () => {
    setFile(null)
    setBatchFiles([])
    setJobDesc("")
    setJobTitle("")
    setResult(null)
    setBatchResults(null)
    setError("")
    setScannedWarning(null)
    setActiveTab("skills")
    setShowAllMissingSkills(false)
    setExpandedFindings({})
    setCompareList([])
    setShowCompareModal(false)
    showToast("Workspace reset")
  }

  const jdWordCount = jobDesc.trim() ? jobDesc.trim().split(/\s+/).filter(Boolean).length : 0

  // Handle Single Analysis
  const handleAnalyze = async () => {
    if (!file) {
      setError("Please upload a PDF or Word (.docx) resume to proceed.")
      return
    }
    if (!jobDesc.trim()) {
      setError("Please paste or type the job description.")
      return
    }
    if (jdWordCount < 15) {
      setError(`The job description is too short (${jdWordCount} words). Please provide at least 15 words detailing the role expectations and technical requirements.`)
      return
    }

    setError("")
    setScannedWarning(null)
    setLoading(true)
    setResult(null)

    const formData = new FormData()
    formData.append("resume", file)
    formData.append("job_description", jobDesc)
    formData.append("job_title", jobTitle || "Target Role")

    try {
      const res = await axios.post(`${API}/analyze`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000
      })

      if (res.data && res.data.success) {
        setResult(res.data)
        showToast("Analysis completed successfully!")
      } else {
        setError(res.data?.error || "Analysis failed on backend.")
      }
    } catch (err) {
      console.error(err)
      const errData = err.response?.data
      if (errData?.error_code === "SCANNED_OR_EMPTY_PDF" || errData?.parse_status === "unreadable") {
        setScannedWarning({
          message: errData.error || "We couldn't extract text from this document — it may be a scanned image. Try uploading a text-based PDF or Word file.",
          diagnostic: errData.diagnostic
        })
      } else {
        setError(
          errData?.error ||
            "Unable to connect to the backend server at " + API + ". Please ensure FastAPI is running."
        )
      }
    } finally {
      setLoading(false)
    }
  }

  // Handle Batch Ranking Analysis
  const handleBatchAnalyze = async () => {
    if (batchFiles.length === 0) {
      setError("Please upload at least one PDF or Word resume for batch ranking.")
      return
    }
    if (!jobDesc.trim()) {
      setError("Please paste or type the target job description.")
      return
    }
    if (jdWordCount < 15) {
      setError(`The job description is too short (${jdWordCount} words). Minimum 15 words required.`)
      return
    }

    setError("")
    setScannedWarning(null)
    setLoading(true)
    setBatchResults(null)
    setCompareList([])

    const formData = new FormData()
    batchFiles.forEach((bf) => {
      formData.append("resumes", bf)
    })
    formData.append("job_description", jobDesc)
    formData.append("job_title", jobTitle || "Target Role")

    try {
      const res = await axios.post(`${API}/analyze-batch`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 90000
      })

      if (res.data && res.data.success) {
        setBatchResults(res.data)
        showToast(`Ranked ${res.data.rankings.length} resumes successfully!`)
      } else {
        setError(res.data?.error || "Batch ranking failed on backend.")
      }
    } catch (err) {
      console.error(err)
      const errData = err.response?.data
      setError(errData?.error || "Error processing batch resumes.")
    } finally {
      setLoading(false)
    }
  }

  // Load Sample Demo Dataset (1-Click Instant Test)
  const handleLoadDemo = async (demoType = "ai") => {
    try {
      setError("")
      setScannedWarning(null)
      const res = await axios.get(`${API}/sample-demo?demo_type=${demoType}`)
      if (res.data && res.data.success) {
        setJobTitle(res.data.job_title)
        setJobDesc(res.data.job_description)
        const byteCharacters = atob(res.data.pdf_base64)
        const byteNumbers = new Array(byteCharacters.length)
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i)
        }
        const byteArray = new Uint8Array(byteNumbers)
        const blob = new Blob([byteArray], { type: "application/pdf" })
        const fileObj = new File([blob], res.data.filename, { type: "application/pdf" })
        setFile(fileObj)
        showToast(`Loaded ${res.data.job_title} Demo!`)
      }
    } catch (e) {
      console.error("Failed to load demo:", e)
      setError("Unable to fetch sample demo. Please ensure backend is running.")
    }
  }

  // Export & View PDF Report
  const handleExportPdf = async (action = "preview") => {
    if (!result) return
    setExportingPdf(true)

    // Pre-open window synchronously if opening in new tab to guarantee popup blockers do not intercept
    let preOpenedTab = null
    if (action === "newTab") {
      preOpenedTab = window.open("about:blank", "_blank")
    }

    try {
      const res = await axios.post(
        `${API}/export-pdf`,
        {
          analysis_data: result,
          job_title: jobTitle || "Target Position",
          candidate_name: result.candidate_filename || "Candidate"
        },
        { responseType: "blob" }
      )

      // Ensure explicit MIME type for PDF
      const blob = new Blob([res.data], { type: "application/pdf" })
      const url = window.URL.createObjectURL(blob)
      const cleanTitle = (jobTitle || "Evaluation_Report").replace(/[^a-zA-Z0-9_-]/g, "_").replace(/^_+|_+$/g, "") || "Report"
      const filename = `CareerPulse_Report_${cleanTitle}.pdf`

      if (action === "newTab") {
        if (preOpenedTab) {
          preOpenedTab.location.href = url
        } else {
          window.open(url, "_blank")
        }
        showToast("PDF report opened in new tab!")
      } else if (action === "download") {
        const a = document.createElement("a")
        a.style.display = "none"
        a.href = url
        a.download = filename
        a.setAttribute("download", filename)
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        showToast(`Downloaded ${filename}`)
        setTimeout(() => window.URL.revokeObjectURL(url), 60000)
      } else {
        // "preview": Open interactive in-app PDF Viewer Modal!
        setPdfPreviewModal({ url, fileName: filename })
      }
    } catch (err) {
      if (preOpenedTab) {
        preOpenedTab.close()
      }
      console.error("PDF export failed:", err)
      showToast("Failed to generate PDF report. Ensure backend is running.")
    } finally {
      setExportingPdf(false)
    }
  }

  const downloadCurrentPdf = () => {
    if (!pdfPreviewModal?.url) return
    const a = document.createElement("a")
    a.style.display = "none"
    a.href = pdfPreviewModal.url
    a.download = pdfPreviewModal.fileName || "CareerPulse_Evaluation_Report.pdf"
    a.setAttribute("download", pdfPreviewModal.fileName || "CareerPulse_Evaluation_Report.pdf")
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    showToast(`Downloaded ${pdfPreviewModal.fileName}`)
  }

  const closePdfModal = () => {
    if (pdfPreviewModal?.url) {
      const oldUrl = pdfPreviewModal.url
      setTimeout(() => window.URL.revokeObjectURL(oldUrl), 30000)
    }
    setPdfPreviewModal(null)
  }

  const handleCopySummary = () => {
    if (!result) return
    const text = `--- CareerPulse AI Match Summary ---
Target Role: ${jobTitle || "Target Role"}
Overall Fit Score: ${result.match_result?.final_score}% (${result.match_result?.verdict})
Keyword Overlap: ${result.match_result?.tfidf_score}%
Semantic Embedding Alignment: ${result.match_result?.embedding_score ?? "N/A"}%
Skill Requirement Coverage: ${result.match_result?.requirement_coverage}%
ATS Compatibility Score: ${result.ats_compatibility?.score}% (${result.ats_compatibility?.rating})
Document Integrity: ${result.document_integrity?.integrity_score ?? 100}% (${result.document_integrity?.status ?? "normal"})
Matching Skills (${result.match_result?.matching_skills?.length}): ${result.match_result?.matching_skills?.join(", ")}
Missing Skills (${result.match_result?.missing_skills?.length}): ${result.match_result?.missing_skills?.join(", ")}
`
    navigator.clipboard.writeText(text)
    showToast("Summary copied to clipboard!")
  }


  // Toggle candidate in batch comparison
  const getCandidateKey = (cand) => `${cand.rank ?? ""}-${cand.filename}`

  const toggleCandidateCompare = (cand) => {
    if (cand.status === "error") return
    const key = getCandidateKey(cand)
    setCompareList((prev) => {
      const exists = prev.some((c) => getCandidateKey(c) === key)
      if (exists) {
        return prev.filter((c) => getCandidateKey(c) !== key)
      } else {
        if (prev.length >= 2) {
          return [prev[1], cand]
        }
        return [...prev, cand]
      }
    })
  }

  // Filter and sort batch candidates
  const filteredRankings = (batchResults?.rankings || [])
    .filter((c) => {
      if (!batchSearch.trim()) return true
      const q = batchSearch.toLowerCase()
      return (
        c.filename.toLowerCase().includes(q) ||
        (c.candidate_email && c.candidate_email.toLowerCase().includes(q)) ||
        (c.matching_skills && c.matching_skills.some((s) => s.toLowerCase().includes(q)))
      )
    })
    .sort((a, b) => {
      if (batchSortBy === "score") return (b.score || 0) - (a.score || 0)
      if (batchSortBy === "ats") return (b.ats_score || 0) - (a.ats_score || 0)
      if (batchSortBy === "integrity") {
        const scoreA = a.document_integrity?.integrity_score ?? 100
        const scoreB = b.document_integrity?.integrity_score ?? 100
        return scoreB - scoreA
      }
      return a.rank - b.rank
    })

  // Calculate extra candidate skills
  const candidateSkills = result?.resume_info?.skills || []
  const matchingSkills = result?.match_result?.matching_skills || []
  const missingSkills = result?.match_result?.missing_skills || []
  const extraSkills = candidateSkills.filter(
    (s) => !matchingSkills.some((m) => m.toLowerCase() === s.toLowerCase())
  )

  const displayedMissingSkills = showAllMissingSkills ? missingSkills : missingSkills.slice(0, 12)
  const isInsufficientData =
    result?.match_result?.verdict_status === "insufficient_data" ||
    result?.match_result?.verdict === "Not enough information to score this pair"

  return (
    <div className="min-h-screen flex flex-col bg-[#070a11] text-slate-100 selection:bg-indigo-500/25 selection:text-indigo-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#0f1422] border border-white/[0.1] shadow-2xl text-xs font-medium text-white backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2">
          <Sparkles size={14} className="text-indigo-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Navbar */}
      <Navbar
        onReset={handleReset}
        apiBaseUrl={API}
        mode={mode}
        setMode={setMode}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        hasResult={!!result}
      />      {/* Dynamic Ambient Aurora Lighting & Mesh */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden bg-grid-mesh">
        <div className="absolute -top-32 left-1/4 w-[650px] h-[650px] aurora-glow-1 rounded-full blur-[140px] opacity-75 animate-pulse" style={{ animationDuration: '8s' }} />
        <div className="absolute top-1/3 -right-24 w-[500px] h-[500px] aurora-glow-2 rounded-full blur-[140px] opacity-65" />
        <div className="absolute -bottom-32 left-1/3 w-[550px] h-[550px] aurora-glow-3 rounded-full blur-[150px] opacity-50" />
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Concise Product Hero (Linear/Vercel style) */}
        <section className="text-center max-w-3xl mx-auto mb-10 pt-2">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-indigo-500/15 via-purple-500/15 to-cyan-500/15 border border-indigo-500/30 text-indigo-200 text-xs font-semibold mb-5 shadow-lg shadow-indigo-500/15 backdrop-blur-xl">
            <Sparkles size={14} className="text-amber-300 animate-pulse" />
            <span>AI-Powered Resume Screening & Alignment Engine</span>
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
            <span className="text-[11px] text-cyan-300 font-mono font-bold">v2.4 Pro</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-white leading-[1.08] font-sans">
            Screen Resumes with{" "}
            <span className="bg-gradient-to-r from-indigo-300 via-purple-300 to-cyan-300 bg-clip-text text-transparent drop-shadow-sm">
              Surgical Precision
            </span>
          </h1>

          <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed font-normal">
            Explainable dual-engine matching, technical skill gap analysis, ATS formatting diagnostics, and document integrity protection.
          </p>

          {/* Quick 1-Click Interactive Demo Presets */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <span className="text-xs text-slate-400 font-medium">Try Live Demo:</span>
            <button
              type="button"
              onClick={() => handleLoadDemo("ai")}
              className="tag-chip inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 shadow-lg shadow-indigo-500/10 cursor-pointer"
            >
              <Sparkles size={14} className="text-amber-300 animate-pulse" />
              <span>Full-Stack AI Engineer</span>
            </button>
            <button
              type="button"
              onClick={() => handleLoadDemo("cloud")}
              className="tag-chip inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 shadow-lg shadow-purple-500/10 cursor-pointer"
            >
              <Zap size={14} className="text-cyan-300" />
              <span>Cloud & DevOps Architect</span>
            </button>
          </div>

          {/* Feature Badges Ribbon */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 max-w-2xl mx-auto">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[11px] text-slate-300 font-medium shadow-sm">
              <Sparkles size={12} className="text-violet-400" />
              <span>EasyOCR & Gemini Vision</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[11px] text-slate-300 font-medium shadow-sm">
              <Brain size={12} className="text-indigo-400" />
              <span>Sentence-Transformers Embeddings</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[11px] text-slate-300 font-medium shadow-sm">
              <ShieldCheck size={12} className="text-emerald-400" />
              <span>Anti-Injection Guard</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[11px] text-slate-300 font-medium shadow-sm">
              <FileText size={12} className="text-cyan-400" />
              <span>ATS Health Score</span>
            </div>
          </div>

          {/* Mode Switcher: Single vs Batch */}
          <div className="mt-8 inline-flex p-1.5 rounded-2xl bg-white/[0.04] border border-white/[0.09] shadow-2xl backdrop-blur-xl">
            <button
              onClick={() => {
                setMode("single")
                setError("")
              }}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === "single"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <FileText size={15} />
              <span>Single Resume</span>
            </button>
            <button
              onClick={() => {
                setMode("batch")
                setError("")
              }}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === "batch"
                  ? "bg-purple-600 text-white shadow-lg shadow-purple-600/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Users size={15} />
              <span>Batch Screening</span>
              <span className="ml-1 px-1.5 py-0.2 rounded text-[9px] bg-white/20 text-white font-black">
                Multi
              </span>
            </button>
          </div>
        </section>

        {/* Input Control Grid (Analysis Workspace) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
          {/* Left Panel: Upload (5 cols) */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="h-full p-6 rounded-2xl saas-card-premium flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {mode === "single" ? <FileText size={17} /> : <Users size={17} />}
                    </div>
                    <div>
                      <h2 className="font-bold text-white text-sm sm:text-base">
                        {mode === "single" ? "Candidate Resume" : "Batch Candidate Resumes"}
                      </h2>
                      <p className="text-xs text-slate-400">
                        {mode === "single" ? "PDF, Word (.docx), or Scanned Image" : "Select multiple candidate files"}
                      </p>
                    </div>
                  </div>

                  {mode === "single" && file && (
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1 bg-rose-500/10 px-2 py-1 rounded-lg border border-rose-500/20 transition-all cursor-pointer"
                    >
                      <Trash2 size={12} />
                      <span>Remove</span>
                    </button>
                  )}

                  {mode === "batch" && batchFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setBatchFiles([])}
                      className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1 bg-rose-500/10 px-2 py-1 rounded-lg border border-rose-500/20 transition-all cursor-pointer"
                    >
                      <Trash2 size={12} />
                      <span>Clear All ({batchFiles.length})</span>
                    </button>
                  )}
                </div>

                {/* Dropzone Area: Single Mode */}
                {mode === "single" ? (
                  <div
                    {...getSingleRootProps()}
                    className={`relative border border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center min-h-[220px] ${
                      isSingleDragActive
                        ? "border-indigo-400 bg-indigo-500/10 scale-[0.99]"
                        : file
                        ? "border-emerald-500/40 bg-emerald-500/[0.04]"
                        : "border-white/[0.12] bg-white/[0.02] hover:border-indigo-500/40 hover:bg-white/[0.03]"
                    }`}
                  >
                    <input {...getSingleInputProps()} />

                    {file ? (
                      <div className="flex flex-col items-center">
                        <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3 shadow-md shadow-emerald-500/10">
                          <FileCheck size={22} />
                        </div>
                        <span className="font-semibold text-white text-sm truncate max-w-[260px]">{file.name}</span>
                        <span className="text-[11px] text-slate-400 mt-0.5">
                          {(file.size / 1024).toFixed(1)} KB • {file.name.toLowerCase().endsWith(".docx") ? "Word Document Ready" : "PDF Document Ready"}
                        </span>
                        <div className="mt-3 px-3 py-1 rounded-full bg-white/[0.05] text-indigo-300 text-[11px] font-medium border border-white/[0.08]">
                          Click or drag to replace
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-indigo-400 mb-3 group-hover:scale-105 transition-transform">
                          <FileText size={20} />
                        </div>
                        <p className="text-sm font-semibold text-slate-200">
                          {isSingleDragActive ? "Drop resume here..." : "Drag & drop candidate resume"}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">Supports PDF & Word (.docx) up to 10MB (max 20 pages)</p>
                        
                        <div className="flex items-center justify-center gap-1.5 mt-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-white/[0.06] text-slate-300 border border-white/[0.08]">.PDF</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-white/[0.06] text-slate-300 border border-white/[0.08]">.DOCX</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30 flex items-center gap-1">
                            <Sparkles size={10} />
                            <span>Scanned OCR</span>
                          </span>
                        </div>

                        <span className="mt-4 inline-block px-4 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 text-xs font-semibold border border-white/[0.1] transition-colors">
                          Browse Computer
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Dropzone Area: Batch Mode */
                  <div className="space-y-3">
                    <div
                      {...getBatchRootProps()}
                      className={`relative border border-dashed rounded-2xl p-5 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center min-h-[160px] ${
                        isBatchDragActive
                          ? "border-purple-400 bg-purple-500/15 scale-[0.99]"
                          : "border-white/[0.12] bg-white/[0.02] hover:border-purple-500/40 hover:bg-white/[0.03]"
                      }`}
                    >
                      <input {...getBatchInputProps()} />
                      <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 mb-2">
                        <Users size={18} />
                      </div>
                      <p className="text-xs font-semibold text-slate-200">
                        {isBatchDragActive ? "Drop files here..." : "Upload Multiple Resumes (PDF / DOCX)"}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Select up to 30 files for concurrent ranking</p>
                    </div>

                    {/* Batch File Queue List */}
                    {batchFiles.length > 0 && (
                      <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                        {batchFiles.map((bf, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs text-slate-300"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <FileCheck size={14} className="text-purple-400 shrink-0" />
                              <span className="truncate">{bf.name}</span>
                              <span className="text-[10px] text-slate-500 font-mono">
                                ({(bf.size / 1024).toFixed(0)} KB)
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                removeBatchFile(idx)
                              }}
                              className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Privacy & Safety Footnote */}
              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-slate-400">
                <span>🔒 In-Memory Analysis</span>
                <span>Max 20 pages &lt;10MB limit</span>
              </div>
            </div>
          </div>

          {/* Right Panel: Job Spec (7 cols) */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="h-full p-6 rounded-2xl saas-card-premium flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 mb-4">
                  <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                    <Briefcase size={17} />
                  </div>
                  <div>
                    <h2 className="font-bold text-white text-sm sm:text-base">Target Job Specification</h2>
                    <p className="text-xs text-slate-400">Position title & technical expectations</p>
                  </div>
                </div>

                {/* Job Title Input */}
                <div className="mb-3.5">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Job Title / Role Name <span className="text-slate-500">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Backend Engineer, Full Stack Developer..."
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full glass-input rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
                  />
                </div>

                {/* Quick Add Skills Suggestions */}
                <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                  <span className="text-[11px] text-slate-400 font-medium">Quick add:</span>
                  {["Python & FastAPI", "React & TypeScript", "AWS & Docker", "Sentence Transformers", "Kubernetes & CI/CD"].map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => setJobDesc((prev) => (prev ? `${prev}, ${skill}` : skill))}
                      className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-indigo-500/20 text-slate-300 hover:text-indigo-300 border border-white/[0.07] hover:border-indigo-500/30 transition-all cursor-pointer"
                    >
                      + {skill}
                    </button>
                  ))}
                </div>

                {/* Job Description Textarea */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      Job Description & Required Qualifications
                    </label>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-md font-mono font-medium ${
                        jdWordCount >= 15
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          : jdWordCount > 0
                          ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          : "text-slate-500"
                      }`}
                    >
                      {jdWordCount} / 15 words min
                    </span>
                  </div>
                  <textarea
                    placeholder="Paste the target job description, required technical stack, certifications, and responsibilities here (minimum 15 words)..."
                    value={jobDesc}
                    onChange={(e) => setJobDesc(e.target.value)}
                    rows={8}
                    className="w-full glass-input rounded-xl px-4 py-3 text-sm placeholder:text-slate-500 resize-none font-sans leading-relaxed"
                  />
                </div>
              </div>

              {/* Action Bar */}
              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between">
                <span className="text-[11px] text-slate-500">Sentence Embeddings + TF-IDF + Gemini LLM</span>
                {jobDesc && (
                  <button
                    type="button"
                    onClick={() => {
                      setJobDesc("")
                      setJobTitle("")
                    }}
                    className="text-[11px] text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Clear Text
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Specialized Scanned / Non-Extractable PDF Alert Banner */}
        {scannedWarning && (
          <div className="mb-8 p-5 rounded-2xl bg-amber-500/[0.08] border border-amber-500/25 text-amber-300 glass-panel animate-in fade-in slide-in-from-top-2">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 shrink-0">
                <FileWarning size={20} />
              </div>
              <div className="flex-1 text-xs sm:text-sm">
                <h3 className="font-bold text-white text-sm sm:text-base mb-1">
                  Unreadable or Scanned Document Detected
                </h3>
                <p className="text-slate-300 leading-relaxed font-medium">
                  {scannedWarning.message}
                </p>
                {scannedWarning.diagnostic && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs bg-black/40 p-2.5 rounded-xl border border-white/5 font-mono text-slate-400">
                    <span>Pages: <strong className="text-white">{scannedWarning.diagnostic.page_count}</strong></span>
                    <span>•</span>
                    <span>Extractable chars: <strong className="text-white">{scannedWarning.diagnostic.char_count ?? 0}</strong> (&lt; 50 limit)</span>
                    <span>•</span>
                    <span>Images detected: <strong className="text-white">{scannedWarning.diagnostic.total_images}</strong></span>
                  </div>
                )}
                <div className="mt-3 text-xs text-amber-200/90 space-y-1">
                  <p className="font-semibold text-white">How to process scanned resumes:</p>
                  <p>• <strong>Free Local Neural OCR:</strong> EasyOCR (CRAFT + CRNN) is built-in and processes scans locally without any API key.</p>
                  <p>• <strong>Cloud Multimodal Vision:</strong> Add your free <code className="text-amber-300 bg-black/40 px-1 py-0.5 rounded">GEMINI_API_KEY</code> in <code className="text-amber-300 bg-black/40 px-1 py-0.5 rounded">backend/.env</code> for high-resolution Google Gemini Vision OCR.</p>
                  <p>• <strong>Or upload standard text PDF/DOCX:</strong> Export directly from Word or Google Docs.</p>
                </div>
              </div>
              <button
                onClick={() => setScannedWarning(null)}
                className="text-amber-400 hover:text-white text-xs cursor-pointer px-2 py-1 rounded-lg hover:bg-white/5"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* General Error Alert Display */}
        {error && (
          <div className="mb-8 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-start gap-3 glass-panel animate-in fade-in">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-xs sm:text-sm">
              <span className="font-semibold text-white">Notice: </span>
              {error}
            </div>
            <button onClick={() => setError("")} className="text-rose-400 hover:text-white text-xs cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Trigger Button or Loading Progress View */}
        {loading ? (
          <div className="my-10">
            <LoadingSteps />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center mb-14">
            {mode === "single" ? (
              <button
                onClick={handleAnalyze}
                disabled={loading}
                className="btn-glow-primary group relative inline-flex items-center justify-center gap-3 px-10 py-4 rounded-2xl font-black text-sm sm:text-base text-white cursor-pointer active:scale-[0.98] transition-all duration-200 disabled:opacity-50 overflow-hidden shadow-2xl shadow-indigo-600/30"
              >
                <div className="absolute inset-0 animate-shimmer pointer-events-none opacity-40" />
                <Brain className="w-5 h-5 text-indigo-200 group-hover:rotate-12 transition-transform" />
                <span>Run AI Match & ATS Analysis</span>
                <ArrowRight className="w-4 h-4 text-white group-hover:translate-x-1 transition-transform" />
              </button>
            ) : (
              <button
                onClick={handleBatchAnalyze}
                disabled={loading || batchFiles.length === 0}
                className="group relative inline-flex items-center justify-center gap-3 px-10 py-4 rounded-2xl font-black text-sm sm:text-base text-white bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 border border-purple-400/30 shadow-2xl shadow-purple-600/30 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-50 overflow-hidden"
              >
                <div className="absolute inset-0 animate-shimmer pointer-events-none opacity-40" />
                <Users className="w-5 h-5 text-purple-200" />
                <span>Rank {batchFiles.length} Candidate Resumes</span>
                <ArrowRight className="w-4 h-4 text-white group-hover:translate-x-1 transition-transform" />
              </button>
            )}
            <p className="text-xs text-slate-400 mt-2.5 flex items-center gap-1.5">
              <ShieldCheck size={13} className="text-emerald-400" />
              <span>In-memory evaluation • Sentence embeddings & prompt injection defense active</span>
            </p>
          </div>
        )}

        {/* BATCH RESULTS LEADERBOARD */}
        {mode === "batch" && batchResults && batchResults.success && (
          <section className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300 mb-12">
            {/* Top Toolbar */}
            <div className="p-5 rounded-2xl glass-panel flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 w-full md:w-auto">
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-400">
                  <Users size={18} />
                </div>
                <div>
                  <h2 className="font-bold text-white text-base">Candidate Screening Leaderboard</h2>
                  <p className="text-xs text-slate-400">
                    Ranked {batchResults.total_resumes} candidates for <span className="text-indigo-300 font-medium">{batchResults.job_title}</span>
                  </p>
                </div>
              </div>

              {/* Search & Sort Controls */}
              <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
                {/* Search Input */}
                <div className="relative flex-1 sm:w-56">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Filter by name or skill..."
                    value={batchSearch}
                    onChange={(e) => setBatchSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Sort Dropdown */}
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <SlidersHorizontal size={13} />
                  <select
                    value={batchSortBy}
                    onChange={(e) => setBatchSortBy(e.target.value)}
                    className="bg-white/[0.04] border border-white/[0.08] text-xs text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="rank" className="bg-slate-900">Rank (Default)</option>
                    <option value="score" className="bg-slate-900">Highest Match</option>
                    <option value="ats" className="bg-slate-900">ATS Score</option>
                    <option value="integrity" className="bg-slate-900">Document Integrity</option>
                  </select>
                </div>

                {/* Candidate Comparison Button (if 2 selected) */}
                {compareList.length === 2 && (
                  <button
                    onClick={() => setShowCompareModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition-all cursor-pointer active:scale-95"
                  >
                    <Scale size={13} />
                    <span>Compare (2 Selected)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Leaderboard Table */}
            <div className="overflow-x-auto rounded-2xl glass-panel border border-white/[0.07]">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#090d16] text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3.5 px-4 w-10">Compare</th>
                    <th className="py-3.5 px-4">Rank</th>
                    <th className="py-3.5 px-4">Candidate / File</th>
                    <th className="py-3.5 px-4">Match Fit Score</th>
                    <th className="py-3.5 px-4">Verdict</th>
                    <th className="py-3.5 px-4">ATS Score</th>
                    <th className="py-3.5 px-4">Integrity</th>
                    <th className="py-3.5 px-4">Top Matching Skills</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredRankings.map((c, idx) => {
                    const isTop = idx === 0 && batchSortBy === "rank"
                    const candKey = getCandidateKey(c)
                    const isSelected = compareList.some((sel) => getCandidateKey(sel) === candKey)
                    const isErrored = c.status === "error"

                    return (
                      <tr
                        key={candKey}
                        className={`hover:bg-white/[0.03] transition-colors ${
                          isSelected ? "bg-indigo-500/[0.08]" : isTop ? "bg-amber-500/[0.03]" : ""
                        }`}
                      >
                        {/* Select checkbox for comparison */}
                        <td className="py-4 px-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={isErrored}
                            onChange={() => toggleCandidateCompare(c)}
                            className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={isErrored ? "Unreadable resume cannot be compared" : "Select candidate for side-by-side comparison"}
                          />
                        </td>

                        {/* Rank Badge */}
                        <td className="py-4 px-4 font-bold">
                          {c.rank === 1 ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black text-xs">
                              🥇 1
                            </span>
                          ) : c.rank === 2 ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-300/20 text-slate-200 border border-slate-300/40 font-black text-xs">
                              🥈 2
                            </span>
                          ) : c.rank === 3 ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-700/20 text-amber-400 border border-amber-700/40 font-black text-xs">
                              🥉 3
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white/[0.04] text-slate-400 font-bold text-xs">
                              #{c.rank}
                            </span>
                          )}
                        </td>

                        {/* File Name & Contact */}
                        <td className="py-4 px-4">
                          <div className="font-semibold text-white truncate max-w-[200px] flex items-center gap-1.5">
                            <span className="truncate">{c.filename}</span>
                            {c.ocr_applied && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30 shrink-0" title="Transcribed via Vision OCR">
                                OCR
                              </span>
                            )}
                          </div>
                          {c.candidate_email && (
                            <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 truncate max-w-[200px]">
                              <Mail size={11} className="text-slate-500 shrink-0" />
                              <span>{c.candidate_email}</span>
                            </div>
                          )}
                        </td>

                        {/* Match Score with visual bar */}
                        <td className="py-4 px-4">
                          <div className="flex items-baseline gap-1">
                            <span className="text-base font-extrabold text-white">{c.score}%</span>
                          </div>
                          <div className="w-24 bg-white/[0.06] h-1.5 rounded-full mt-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                c.score >= 75
                                  ? "bg-emerald-500"
                                  : c.score >= 50
                                  ? "bg-indigo-500"
                                  : "bg-rose-500"
                              }`}
                              style={{ width: `${Math.min(100, c.score)}%` }}
                            />
                          </div>
                        </td>

                        {/* Verdict */}
                        <td className="py-4 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                              c.verdict_status === "insufficient_data"
                                ? "bg-amber-500/15 text-amber-300 border border-amber-500/25"
                                : c.score >= 75
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25"
                                : c.score >= 50
                                ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/25"
                                : "bg-rose-500/15 text-rose-300 border border-rose-500/25"
                            }`}
                          >
                            {c.verdict}
                          </span>
                        </td>

                        {/* ATS Score */}
                        <td className="py-4 px-4">
                          <span className="font-bold text-slate-200">
                            {c.ats_score ? `${c.ats_score}%` : "—"}
                          </span>
                        </td>

                        {/* Document Integrity */}
                        <td className="py-4 px-4">
                          {c.document_integrity ? (
                            <div className="flex flex-col gap-0.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                                  c.document_integrity.status === "requires_review"
                                    ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                    : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                }`}
                              >
                                <span>{c.document_integrity.integrity_score}%</span>
                                <span className="text-[9px] opacity-75">
                                  {c.document_integrity.status === "requires_review" ? "Review" : "Normal"}
                                </span>
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-500 text-xs">—</span>
                          )}
                        </td>

                        {/* Matching Skills */}
                        <td className="py-4 px-4">
                          <div className="flex flex-wrap gap-1 max-w-[240px]">
                            {c.matching_skills && c.matching_skills.length > 0 ? (
                              c.matching_skills.slice(0, 3).map((sk, i) => (
                                <span
                                  key={i}
                                  className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 capitalize"
                                >
                                  {sk}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-500 text-xs italic">No direct matches</span>
                            )}
                            {c.matching_skills && c.matching_skills.length > 3 && (
                              <span className="text-[10px] text-slate-400 font-mono self-center">
                                +{c.matching_skills.length - 3}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* SINGLE RESUME RESULTS HUB */}
        {mode === "single" && result && result.success && (
          <section className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Top Results Header / Actions */}
            <div className="p-4 rounded-2xl glass-panel flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-bold text-white text-base">Match Analysis Completed</h2>
                    {result.file_format && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white/[0.06] text-slate-300 border border-white/[0.08] uppercase">
                        {result.file_format}
                      </span>
                    )}
                    {result.extraction_mode && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        {result.extraction_mode}
                      </span>
                    )}
                    {result.document_integrity && (
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                          result.document_integrity.status === "requires_review"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                            : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                        }`}
                      >
                        🛡️ Integrity: {result.document_integrity.integrity_score}% (
                        {result.document_integrity.status === "requires_review" ? "Requires Review" : "Normal"})
                      </span>
                    )}
                    {result.ocr_applied && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30 flex items-center gap-1">
                        <Sparkles size={11} className="text-violet-400" />
                        <span>Vision OCR Active</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Evaluated against <span className="text-indigo-300 font-medium">{jobTitle || "Target Role"}</span>
                    {result.resume_info?.seniority && result.resume_info.seniority !== "Not specified" && (
                      <span className="ml-2 text-slate-500">• Candidate Level: <span className="text-slate-300 font-medium">{result.resume_info.seniority}</span></span>
                    )}
                  </p>
                </div>
              </div>

              {/* Action Buttons: Export PDF (In-App View), Download & Copy Summary */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportPdf("preview")}
                  disabled={exportingPdf}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-md shadow-indigo-600/30 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                  title="Open and view interactive PDF evaluation report"
                >
                  <Eye size={14} />
                  <span>{exportingPdf ? "Generating..." : "Export PDF Report"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleExportPdf("download")}
                  disabled={exportingPdf}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-slate-200 border border-white/[0.09] transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                  title="Directly download PDF file to computer"
                >
                  <Download size={13} />
                  <span className="hidden sm:inline">Download</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-slate-200 border border-white/[0.09] transition-all cursor-pointer active:scale-95"
                  title="Copy formatted evaluation summary to clipboard"
                >
                  <Copy size={13} />
                  <span className="hidden sm:inline">Copy Summary</span>
                </button>
              </div>
            </div>

            {/* Scanned Resume OCR Rescue Notice */}
            {result.ocr_applied && (
              <div className="p-3.5 rounded-2xl bg-violet-500/[0.08] border border-violet-500/25 text-violet-300 glass-panel flex items-start gap-3 animate-in fade-in">
                <div className="p-2 rounded-xl bg-violet-500/20 text-violet-300 shrink-0">
                  <Sparkles size={18} />
                </div>
                <div className="flex-1 text-xs sm:text-sm">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <h4 className="font-bold text-white text-xs sm:text-sm">
                      Scanned Document Transcribed via Multimodal AI Vision OCR
                    </h4>
                    <span className="px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 text-[10px] font-mono">
                      {result.ocr_provider || "EasyOCR (CRAFT + CRNN)"}
                    </span>
                  </div>
                  <p className="text-slate-300 text-xs leading-relaxed">
                    This resume was detected as a scanned image / non-extractable PDF. Text was automatically transcribed across {result.pages_transcribed || result.resume_info?.page_count || 1} page(s) using high-precision Vision OCR, enabling full skill extraction, ATS audit, and compatibility scoring.
                  </p>
                </div>
              </div>
            )}

            {/* Insufficient Data Alert */}
            {isInsufficientData && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-300 glass-panel flex items-start gap-3">
                <Info size={18} className="text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <span className="font-bold text-white">Not Enough Information to Score This Pair: </span>
                  We could not extract sufficient identifiable technical skills from either the candidate resume or the job description.
                  Please ensure both texts include clear technical skills and job requirements so we can calculate a meaningful match.
                </div>
              </div>
            )}

            {/* Executive Match Score & Quick Profile Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Radial Match Score Card (5 cols) */}
              <div className="lg:col-span-5 p-6 rounded-2xl glass-panel flex flex-col items-center justify-center text-center">
                <ScoreGauge
                  score={result.match_result?.final_score}
                  verdict={result.match_result?.verdict}
                  tfidfScore={result.match_result?.tfidf_score}
                  semanticScore={result.match_result?.semantic_score}
                  atsScore={result.ats_compatibility?.score}
                  coverageRatio={result.match_result?.requirement_coverage}
                />
              </div>

              {/* 4 Quick Profile Stat Cards (7 cols) */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Stat 1: Matching Skills */}
                <div className="p-5 rounded-2xl glass-card border border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] to-transparent flex flex-col justify-between hover:border-emerald-400/50 hover:shadow-lg hover:shadow-emerald-500/10 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Matching Skills
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                      <CheckCircle2 size={16} />
                    </div>
                  </div>
                  <div className="mt-2">
                    <span className="text-3xl sm:text-4xl font-black text-white">
                      {result.match_result?.matching_skills?.length || 0}
                    </span>
                    <span className="text-xs text-slate-400 ml-1.5 font-medium">
                      / {result.job_info?.skills_required?.length || 0} required
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-300/90 mt-1 font-medium">
                    {result.match_result?.requirement_coverage || 0}% coverage of role requirements
                  </p>
                </div>

                {/* Stat 2: Skill Gaps */}
                <div className="p-5 rounded-2xl glass-card border border-rose-500/25 bg-gradient-to-br from-rose-500/[0.08] to-transparent flex flex-col justify-between hover:border-rose-400/50 hover:shadow-lg hover:shadow-rose-500/10 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-rose-400">Skill Gaps</span>
                    <div className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-300 flex items-center justify-center">
                      <AlertTriangle size={16} />
                    </div>
                  </div>
                  <div className="mt-2">
                    <span className="text-3xl sm:text-4xl font-black text-white">
                      {result.match_result?.missing_skills?.length || 0}
                    </span>
                    <span className="text-xs text-slate-400 ml-1.5 font-medium">missing skills</span>
                  </div>
                  <p className="text-[11px] text-rose-300/90 mt-1 font-medium">Recommended competencies to highlight</p>
                </div>

                {/* Stat 3: ATS Score */}
                <div className="p-5 rounded-2xl glass-card border border-indigo-500/25 bg-gradient-to-br from-indigo-500/[0.08] to-transparent flex flex-col justify-between hover:border-indigo-400/50 hover:shadow-lg hover:shadow-indigo-500/10 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                      ATS Readability
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center">
                      <ShieldCheck size={16} />
                    </div>
                  </div>
                  <div className="mt-2">
                    <span className="text-3xl sm:text-4xl font-black text-white">
                      {result.ats_compatibility?.score || 90}%
                    </span>
                    <span className="text-xs text-slate-400 ml-1.5 font-medium">parseability</span>
                  </div>
                  <p className="text-[11px] text-indigo-300/90 mt-1 font-medium">
                    {result.ats_compatibility?.rating || "Standard ATS Format"}
                  </p>
                </div>

                {/* Stat 4: Document Health */}
                <div className="p-5 rounded-2xl glass-card border border-amber-500/25 bg-gradient-to-br from-amber-500/[0.08] to-transparent flex flex-col justify-between hover:border-amber-400/50 hover:shadow-lg hover:shadow-amber-500/10 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Document Integrity
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center">
                      <ShieldAlert size={16} />
                    </div>
                  </div>
                  <div className="mt-2">
                    <span className="text-3xl sm:text-4xl font-black text-white">
                      {result.document_integrity?.integrity_score ?? 100}%
                    </span>
                    <span className="text-xs text-slate-400 ml-1.5 font-medium">
                      {result.document_integrity?.status === "requires_review" ? "Requires Review" : "Clean"}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-300/90 mt-1 font-medium">
                    {result.document_integrity?.findings?.length
                      ? `${result.document_integrity.findings.length} formatting note(s)`
                      : "0 hidden elements detected"}
                  </p>
                </div>
              </div>
            </div>

            {/* Navigation Tabs for Deep Dive */}
            <div className="border-b border-white/[0.08] flex items-center gap-2 overflow-x-auto pb-1.5">
              <button
                onClick={() => setActiveTab("skills")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "skills"
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
                }`}
              >
                <Zap size={14} className={activeTab === "skills" ? "text-white" : "text-indigo-400"} />
                <span>Skills Matrix & Gaps</span>
                <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-mono ${activeTab === "skills" ? "bg-white/20 text-white" : "bg-white/[0.08] text-slate-400"}`}>
                  {(result.match_result?.matching_skills?.length || 0) +
                    (result.match_result?.missing_skills?.length || 0)}
                </span>
              </button>

              <button
                onClick={() => setActiveTab("coach")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "coach"
                    ? "bg-purple-600 text-white shadow-lg shadow-purple-600/30"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
                }`}
              >
                <Sparkles size={14} className={activeTab === "coach" ? "text-amber-300 animate-pulse" : "text-purple-400"} />
                <span>AI Career Coach</span>
                <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${activeTab === "coach" ? "bg-white/20 text-white" : "bg-purple-500/20 text-purple-300"}`}>
                  AI
                </span>
              </button>

              <button
                onClick={() => setActiveTab("integrity")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "integrity"
                    ? "bg-amber-600 text-white shadow-lg shadow-amber-600/30"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
                }`}
              >
                <ShieldAlert size={14} className={activeTab === "integrity" ? "text-white" : "text-amber-400"} />
                <span>Document Integrity</span>
                <span
                  className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                    activeTab === "integrity"
                      ? "bg-white/20 text-white"
                      : result.document_integrity?.status === "requires_review"
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                      : "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                  }`}
                >
                  {result.document_integrity?.integrity_score ?? 100}%
                </span>
              </button>

              <button
                onClick={() => setActiveTab("entities")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "entities"
                    ? "bg-cyan-600 text-white shadow-lg shadow-cyan-600/30"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.05]"
                }`}
              >
                <Layers size={14} className={activeTab === "entities" ? "text-white" : "text-cyan-400"} />
                <span>Resume Entities</span>
              </button>
            </div>

            {/* TAB 1: Skills Matrix & Gaps */}
            {activeTab === "skills" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Matching Skills */}
                  <div className="p-6 rounded-2xl glass-panel">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                          <CheckCircle2 size={15} />
                        </div>
                        <h3 className="font-bold text-white text-sm">
                          Strong Matches ({result.match_result?.matching_skills?.length || 0})
                        </h3>
                      </div>
                      <span className="text-[11px] text-emerald-400 font-medium">Verified in Resume</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {result.match_result?.matching_skills?.length > 0 ? (
                        result.match_result.matching_skills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 shadow-sm"
                          >
                            <Check size={12} className="text-emerald-400" />
                            <span className="capitalize">{skill}</span>
                          </span>
                        ))
                      ) : (
                        <p className="text-xs text-slate-400 italic">No direct matching skills found.</p>
                      )}
                    </div>
                  </div>

                  {/* Missing Skills (Skill Gaps) */}
                  <div className="p-6 rounded-2xl glass-panel">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-rose-500/15 text-rose-400 flex items-center justify-center">
                          <AlertTriangle size={15} />
                        </div>
                        <h3 className="font-bold text-white text-sm">
                          Skill Gaps ({result.match_result?.missing_skills?.length || 0})
                        </h3>
                      </div>
                      <span className="text-[11px] text-slate-400">Click to explore free learning paths</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {displayedMissingSkills.length > 0 ? (
                        displayedMissingSkills.map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => setSelectedSkillForModal(skill)}
                            className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 hover:border-rose-400 transition-all cursor-pointer active:scale-95 shadow-sm"
                            title={`Click to view free learning resources for ${skill}`}
                          >
                            <span className="capitalize">{skill}</span>
                            <ExternalLink size={11} className="text-rose-400 opacity-60 group-hover:opacity-100" />
                          </button>
                        ))
                      ) : (
                        <p className="text-xs text-emerald-400 font-medium flex items-center gap-1.5">
                          <CheckCircle2 size={14} /> Outstanding! Candidate covers all required skills in this job spec.
                        </p>
                      )}
                    </div>

                    {missingSkills.length > 12 && (
                      <div className="mt-4 pt-3 border-t border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => setShowAllMissingSkills(!showAllMissingSkills)}
                          className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 cursor-pointer"
                        >
                          {showAllMissingSkills ? (
                            <>
                              <ChevronUp size={13} />
                              <span>Show Top 12 Gaps</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown size={13} />
                              <span>Show All {missingSkills.length} Missing Skills (+{missingSkills.length - 12} more)</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Additional Candidate Strengths */}
                {extraSkills.length > 0 && (
                  <div className="p-6 rounded-2xl glass-panel">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                          <Sparkles size={15} />
                        </div>
                        <h3 className="font-bold text-white text-sm">
                          Additional Candidate Strengths ({extraSkills.length})
                        </h3>
                      </div>
                      <span className="text-[11px] text-slate-400">Present in resume (Bonus competencies)</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {extraSkills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white/[0.04] text-slate-300 border border-white/[0.06] capitalize"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Keyword Match Heatmap */}
                {result.match_result?.keyword_heatmap?.length > 0 && (
                  <div className="p-6 rounded-2xl glass-panel space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
                          <TrendingUp size={15} />
                        </div>
                        <div>
                          <h3 className="font-bold text-white text-sm">
                            Keyword Match Heatmap ({result.match_result.keyword_heatmap.length})
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            Top skills and shared context terms driving your TF-IDF &amp; match score
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                          Skill Match
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400" />
                          Context Keyword
                        </span>
                      </div>
                    </div>

                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={result.match_result.keyword_heatmap.slice(0, 10).map((item) => ({
                            ...item,
                            weightPct: Math.round((item.importance || 0) * 100)
                          }))}
                          layout="vertical"
                          margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                        >
                          <XAxis type="number" domain={[0, 100]} hide />
                          <YAxis
                            type="category"
                            dataKey="term"
                            width={110}
                            tick={{ fill: "#cbd5e1", fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: "rgba(255,255,255,0.03)" }}
                            contentStyle={{
                              backgroundColor: "#0f172a",
                              border: "1px solid rgba(255,255,255,0.1)",
                              borderRadius: "10px",
                              fontSize: "12px",
                              color: "#f8fafc"
                            }}
                            formatter={(val, _name, props) => [
                              `${val}% weight (${props.payload.occurrences}x in resume)`,
                              props.payload.label
                            ]}
                          />
                          <Bar dataKey="weightPct" radius={[0, 6, 6, 0]} barSize={14}>
                            {result.match_result.keyword_heatmap.slice(0, 10).map((entry, idx) => (
                              <Cell
                                key={`${entry.term}-${idx}`}
                                fill={entry.type === "skill" ? "#34d399" : "#22d3ee"}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-white/[0.06]">
                      {result.match_result.keyword_heatmap.map((item) => (
                        <span
                          key={item.term}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                            item.type === "skill"
                              ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                              : "bg-cyan-500/10 text-cyan-300 border-cyan-500/25"
                          }`}
                          title={item.label}
                        >
                          <span className="capitalize">{item.term}</span>
                          <span className="text-[10px] font-mono opacity-75">
                            {item.occurrences}x
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB: AI Career Coach & Strategic Recommendations */}
            {activeTab === "coach" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* Executive Assessment Hero Banner */}
                <div className="p-6 sm:p-8 rounded-2xl glass-card border border-purple-500/30 bg-gradient-to-br from-purple-900/20 via-indigo-950/20 to-black/40 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
                  <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 shadow-lg shadow-purple-500/20">
                        <Brain size={22} className="text-purple-300" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-white text-lg">Executive Fit & Career Evaluation</h3>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                            <Sparkles size={11} className="text-amber-300" />
                            AI Coach
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Personalized talent strategy tailored for <span className="text-purple-300 font-medium">{jobTitle || "Target Role"}</span>
                        </p>
                      </div>
                    </div>
                    {result.ai_advice?.provider && (
                      <span className="text-[11px] font-mono px-3 py-1 rounded-lg bg-white/[0.04] text-slate-400 border border-white/[0.06] self-start md:self-auto">
                        Engine: {result.ai_advice.provider}
                      </span>
                    )}
                  </div>

                  <div className="relative z-10 mt-5 p-4 sm:p-5 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    <span className="text-xs font-bold uppercase tracking-wider text-purple-400 block mb-2">
                      Strategic Assessment
                    </span>
                    <p className="text-sm sm:text-base text-slate-200 leading-relaxed font-normal">
                      {result.ai_advice?.advice?.assessment ||
                        `Candidate presents an overall compatibility rating of ${Math.round(result.match_result?.final_score || 0)}% against target requirements. Closing the identified skill gaps will position this profile for top-tier consideration.`}
                    </p>
                  </div>
                </div>

                {/* 3 Strategic Action Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Card 1: High-Priority Skills */}
                  <div className="p-6 rounded-2xl glass-panel border border-white/[0.08] flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2.5 mb-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                          <GraduationCap size={16} />
                        </div>
                        <h4 className="font-bold text-white text-sm">Skills to Acquire</h4>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line mb-4">
                        {result.ai_advice?.advice?.skills_to_learn ||
                          (result.match_result?.missing_skills?.length > 0
                            ? `Focus on mastering ${result.match_result.missing_skills.slice(0, 3).join(", ")}, which represent the primary requirement gaps for this role.`
                            : "Profile already encompasses all essential technical requirements.")}
                      </p>
                    </div>

                    {/* Interactive Quick Learning Launcher */}
                    {result.match_result?.missing_skills?.length > 0 && (
                      <div className="pt-4 border-t border-white/[0.06]">
                        <span className="text-[11px] font-semibold text-indigo-300 uppercase tracking-wider block mb-2">
                          Launch Interactive Course Paths:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {result.match_result.missing_skills.slice(0, 4).map((skill) => (
                            <button
                              key={skill}
                              type="button"
                              onClick={() => setSelectedSkillForModal(skill)}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/25 hover:border-indigo-400 transition-all cursor-pointer flex items-center gap-1 active:scale-95"
                            >
                              <span>{skill}</span>
                              <ArrowRight size={11} />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card 2: Resume Improvements */}
                  <div className="p-6 rounded-2xl glass-panel border border-white/[0.08] flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2.5 mb-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                          <FileCheck size={16} />
                        </div>
                        <h4 className="font-bold text-white text-sm">Resume Impact Upgrades</h4>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                        {result.ai_advice?.advice?.resume_tips ||
                          "1. Quantify achievements with metrics (e.g. 'improved latency by 35%').\n2. Ensure standard section headings (Experience, Education, Skills) for optimal ATS readability.\n3. Mirror relevant keywords from the job description in your project bullet points."}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-white/[0.06] mt-4 flex items-center justify-between text-xs text-slate-400">
                      <span>ATS Readability Score:</span>
                      <span className="font-bold text-emerald-400">{result.ats_compatibility?.score || 90}%</span>
                    </div>
                  </div>

                  {/* Card 3: Technical Interview Strategy */}
                  <div className="p-6 rounded-2xl glass-panel border border-white/[0.08] flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2.5 mb-3">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                          <TrendingUp size={16} />
                        </div>
                        <h4 className="font-bold text-white text-sm">Interview Talking Points</h4>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                        {result.ai_advice?.advice?.interview_tips ||
                          `Prepare system design and architecture walk-throughs showcasing your experience with ${result.match_result?.matching_skills?.slice(0, 3).join(", ") || "core technical capabilities"}.`}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-white/[0.06] mt-4 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">Verified strengths:</span>
                      <span className="text-xs font-semibold text-amber-300">
                        {result.match_result?.matching_skills?.length || 0} matching skills
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Document Integrity & Hidden Content Audit */}
            {activeTab === "integrity" && (
              <div className="space-y-6">
                {result.document_integrity ? (
                  <>
                    {/* Header Integrity Score Card */}
                    <div className="p-6 rounded-2xl glass-panel border border-white/[0.08] flex flex-col md:flex-row items-center justify-between gap-6">
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-2xl border shadow-lg ${
                            result.document_integrity.status === "requires_review"
                              ? "bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-amber-500/10"
                              : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-emerald-500/10"
                          }`}
                        >
                          {result.document_integrity.integrity_score}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-white text-base sm:text-lg">Document Integrity & Parseability</h3>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                result.document_integrity.status === "requires_review"
                                  ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                                  : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                              }`}
                            >
                              {result.document_integrity.status === "requires_review" ? "Requires Review" : "Normal"}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1">
                            Classification:{" "}
                            <span className="font-mono text-indigo-300 font-semibold">
                              {result.document_integrity.classification}
                            </span>
                            {" "}• Format:{" "}
                            <span className="font-mono text-slate-300 uppercase">
                              {result.file_format || "Document"}
                            </span>
                            {result.document_integrity.checks?.visual_parser_match?.alignment_ratio !== undefined && (
                              <span>
                                {" "}• Visual Alignment:{" "}
                                <strong className="text-white">
                                  {Math.round(result.document_integrity.checks.visual_parser_match.alignment_ratio * 100)}%
                                </strong>
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Score Breakdown / Visual Indicator */}
                      <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 border-white/[0.06] pt-4 md:pt-0">
                        <div className="text-right">
                          <span className="text-[11px] uppercase tracking-wider text-slate-400 block font-semibold">
                            Total Findings
                          </span>
                          <span className="text-2xl font-extrabold text-white">
                            {result.document_integrity.findings?.length || 0}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] uppercase tracking-wider text-slate-400 block font-semibold">
                            Confidence
                          </span>
                          <span className="text-2xl font-extrabold text-emerald-400">
                            {Math.round(
                              (result.document_integrity.confidence ??
                                result.document_integrity.checks?.visual_parser_match?.confidence ??
                                0.9) * 100
                            )}%
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 4 Core Checks Summary Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* Check 1: Hidden Text */}
                      <div className="p-4 rounded-xl glass-card border border-white/[0.06] flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-slate-300">Hidden Text</span>
                          {result.document_integrity.checks?.hidden_text?.status === "warning" ? (
                            <AlertTriangle size={15} className="text-amber-400" />
                          ) : (
                            <CheckCircle2 size={15} className="text-emerald-400" />
                          )}
                        </div>
                        <span className="text-sm font-bold text-white">
                          {result.document_integrity.checks?.hidden_text?.count
                            ? `${result.document_integrity.checks.hidden_text.count} element(s) flagged`
                            : "None detected"}
                        </span>
                        <p className="text-[11px] text-slate-400 mt-1">Word vanish/hidden XML properties</p>
                      </div>

                      {/* Check 2: Visual vs Parser Text */}
                      <div className="p-4 rounded-xl glass-card border border-white/[0.06] flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-slate-300">Visual vs. Extracted</span>
                          {result.document_integrity.checks?.visual_parser_match?.status === "warning" ? (
                            <AlertTriangle size={15} className="text-amber-400" />
                          ) : (
                            <CheckCircle2 size={15} className="text-emerald-400" />
                          )}
                        </div>
                        <span className="text-sm font-bold text-white">
                          {result.document_integrity.checks?.visual_parser_match?.status === "warning"
                            ? "Discrepancy noted"
                            : "Consistent text layer"}
                        </span>
                        <p className="text-[11px] text-slate-400 mt-1">Rendered vs. raw structure match</p>
                      </div>

                      {/* Check 3: Document Structure */}
                      <div className="p-4 rounded-xl glass-card border border-white/[0.06] flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-slate-300">Structure & Elements</span>
                          {result.document_integrity.checks?.document_structure?.status === "warning" ? (
                            <AlertTriangle size={15} className="text-amber-400" />
                          ) : (
                            <CheckCircle2 size={15} className="text-emerald-400" />
                          )}
                        </div>
                        <span className="text-sm font-bold text-white">
                          {result.document_integrity.checks?.document_structure?.status === "warning"
                            ? "Unusual structure"
                            : "Standard layout"}
                        </span>
                        <p className="text-[11px] text-slate-400 mt-1">Tables, headers, footers & drawings</p>
                      </div>

                      {/* Check 4: Microscopic / Low-Contrast */}
                      {(() => {
                        const legibilityCheck = result.document_integrity.checks?.text_legibility
                        const legibilityFindingsCount =
                          legibilityCheck?.count ??
                          (result.document_integrity.findings || []).filter(
                            (f) => f.type === "microscopic_text" || f.type === "inconspicuous_color"
                          ).length
                        const isLegibilityWarn =
                          legibilityCheck?.status === "warning" || legibilityFindingsCount > 0
                        return (
                          <div className="p-4 rounded-xl glass-card border border-white/[0.06] flex flex-col justify-between">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-semibold text-slate-300">Text Legibility</span>
                              {isLegibilityWarn ? (
                                <AlertTriangle size={15} className="text-amber-400" />
                              ) : (
                                <CheckCircle2 size={15} className="text-emerald-400" />
                              )}
                            </div>
                            <span className="text-sm font-bold text-white">
                              {isLegibilityWarn
                                ? `${legibilityFindingsCount} legibility issue(s)`
                                : "Standard visibility"}
                            </span>
                            <p className="text-[11px] text-slate-400 mt-1">Font size (&gt;2pt) &amp; background contrast</p>
                          </div>
                        )
                      })()}
                    </div>

                    {/* Contributing Factors & Deductions */}
                    {result.document_integrity.score_deductions && result.document_integrity.score_deductions.length > 0 && (
                      <div className="p-5 rounded-2xl glass-panel border border-white/[0.08]">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-2">
                          <AlertTriangle size={14} className="text-amber-400" />
                          <span>Score Deductions & Contributing Factors</span>
                        </h4>
                        <div className="space-y-2">
                          {result.document_integrity.score_deductions.map((d, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05] text-xs"
                            >
                              <span className="text-slate-300">{d.factor}</span>
                              <span className="font-mono font-bold text-amber-400">-{d.deduction} pts</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Findings Detailed Evidence List */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                          <FileSearch size={16} className="text-indigo-400" />
                          <span>Detailed Integrity Findings ({result.document_integrity.findings?.length || 0})</span>
                        </h4>
                        <span className="text-xs text-slate-400">Click to expand details and explanations</span>
                      </div>

                      {result.document_integrity.findings && result.document_integrity.findings.length > 0 ? (
                        <div className="space-y-3">
                          {result.document_integrity.findings.map((f, idx) => {
                            const isExpanded = !!expandedFindings[idx]
                            return (
                              <div
                                key={idx}
                                className="rounded-2xl glass-panel border border-white/[0.08] overflow-hidden transition-all"
                              >
                                <div
                                  onClick={() => toggleFinding(idx)}
                                  className="p-4 flex items-center justify-between cursor-pointer hover:bg-white/[0.03] transition-colors"
                                >
                                  <div className="flex items-center gap-3">
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                                        f.severity === "high"
                                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                          : f.severity === "medium"
                                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                          : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                      }`}
                                    >
                                      {f.severity} severity
                                    </span>
                                    <span className="font-semibold text-white text-xs sm:text-sm capitalize">
                                      {f.type?.replace(/_/g, " ")}
                                    </span>
                                    <span className="text-xs text-slate-400">
                                      at <strong className="text-slate-300">{f.location}</strong>
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 text-slate-400">
                                    <span className="text-[11px] hidden sm:inline">
                                      {isExpanded ? "Collapse" : "Details"}
                                    </span>
                                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                  </div>
                                </div>

                                {isExpanded && (
                                  <div className="px-5 pb-5 pt-2 border-t border-white/[0.05] space-y-3 text-xs">
                                    <div>
                                      <span className="font-semibold text-slate-300 block mb-1">Reason:</span>
                                      <p className="text-slate-400 leading-relaxed">{f.reason}</p>
                                    </div>

                                    {f.text_preview && (
                                      <div>
                                        <span className="font-semibold text-slate-300 block mb-1">
                                          Detected Text Preview:
                                        </span>
                                        <div className="p-3 rounded-xl bg-black/40 font-mono text-[11px] text-amber-200 border border-white/5 overflow-x-auto whitespace-pre-wrap">
                                          {f.text_preview}
                                        </div>
                                      </div>
                                    )}

                                    {f.why_it_matters && (
                                      <div className="p-3 rounded-xl bg-indigo-500/[0.08] border border-indigo-500/20 text-indigo-300">
                                        <span className="font-semibold block mb-0.5 text-white">Why this matters:</span>
                                        <p className="leading-relaxed text-[11px]">{f.why_it_matters}</p>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      ) : (
                        <div className="p-6 rounded-2xl glass-panel border border-emerald-500/20 bg-emerald-950/10 text-center">
                          <CheckCircle2 size={24} className="text-emerald-400 mx-auto mb-2" />
                          <h4 className="font-bold text-white text-sm">No Document Integrity Issues Detected</h4>
                          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                            The document&apos;s internal text streams match standard visual rendering. No hidden text, microscopic fonts, or parser-invisible elements were detected.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Ethical Non-Accusatory Disclaimer */}
                    <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] text-slate-400 text-xs flex items-start gap-3">
                      <Info size={16} className="text-indigo-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-200">Document Integrity Notice: </span>
                        This analysis detects formatting differences between the document structure and standard parser extraction. Unusual formatting can occur naturally from template converters, nested tables, or word processor export filters. Findings are intended for human review and do not imply intentional manipulation.
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-8 rounded-2xl glass-panel text-center">
                    <Info size={24} className="text-slate-400 mx-auto mb-2" />
                    <h3 className="font-bold text-white text-base">Integrity Analysis Unavailable</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Integrity verification was not generated for this file. Normal resume parsing and skill matching have proceeded as expected.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Resume Entities & Contact */}
            {activeTab === "entities" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Contact & Credentials */}
                <div className="p-6 rounded-2xl glass-panel space-y-4">
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <Mail size={16} className="text-indigo-400" />
                    <span>Contact Information</span>
                  </h3>

                  <div className="space-y-2.5">
                    <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.05] flex items-center justify-between text-xs">
                      <span className="text-slate-400 flex items-center gap-1.5">
                        <Mail size={13} /> Email Address:
                      </span>
                      <span className="font-semibold text-white">
                        {result.resume_info?.email || "Not detected in document"}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.05] flex items-center justify-between text-xs">
                      <span className="text-slate-400 flex items-center gap-1.5">
                        <Phone size={13} /> Phone Number:
                      </span>
                      <span className="font-semibold text-white">
                        {result.resume_info?.phone || "Not detected in document"}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.05] flex items-center justify-between text-xs">
                      <span className="text-slate-400 flex items-center gap-1.5">
                        <GraduationCap size={13} /> Education Qualifications:
                      </span>
                      <span className="font-semibold text-indigo-300">
                        {result.resume_info?.education?.length > 0
                          ? result.resume_info.education.join(", ")
                          : "Not explicitly matched"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Extracted Named Entities (spaCy) */}
                <div className="p-6 rounded-2xl glass-panel space-y-4">
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <Building2 size={16} className="text-purple-400" />
                    <span>Named Entities (spaCy NLP)</span>
                  </h3>

                  <div className="space-y-3 text-xs">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                        Organizations & Companies
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {result.resume_info?.entities?.organizations?.length > 0 ? (
                          result.resume_info.entities.organizations.map((org, i) => (
                            <span key={i} className="px-2.5 py-1 rounded-lg bg-white/[0.04] text-slate-200 border border-white/[0.06]">
                              {org}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-500 italic">None detected</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                        Locations (GPE)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {result.resume_info?.entities?.locations?.length > 0 ? (
                          result.resume_info.entities.locations.map((loc, i) => (
                            <span key={i} className="px-2.5 py-1 rounded-lg bg-white/[0.04] text-slate-200 border border-white/[0.06]">
                              {loc}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-500 italic">None detected</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Candidate Side-by-Side Comparison Modal */}
      {showCompareModal && compareList.length === 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-3xl bg-[#0d121f] border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between bg-white/[0.02]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400">
                  <Scale size={16} />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">Candidate Side-by-Side Comparison</h3>
                  <p className="text-[11px] text-slate-400">Comparing 2 candidates against {batchResults?.job_title || "Target Role"}</p>
                </div>
              </div>
              <button
                onClick={() => setShowCompareModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.05] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Comparison Grid */}
            <div className="p-6 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-6">
                {compareList.map((cand, idx) => (
                  <div key={idx} className="p-5 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-400">Candidate {idx === 0 ? "A" : "B"}</span>
                      <span className="text-xs text-slate-400 font-mono">Rank #{cand.rank}</span>
                    </div>

                    <div>
                      <h4 className="font-bold text-white text-base truncate">{cand.filename}</h4>
                      {cand.candidate_email && (
                        <p className="text-xs text-slate-400 truncate">{cand.candidate_email}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06]">
                      <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 block">Match Score</span>
                        <span className="text-2xl font-black text-white">{cand.score}%</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 block">ATS Score</span>
                        <span className="text-2xl font-black text-emerald-400">{cand.ats_score ?? 90}%</span>
                      </div>
                    </div>

                    <div>
                      <span className="text-xs font-semibold text-slate-300 block mb-1">
                        Matching Skills ({cand.matching_skills?.length || 0}):
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {cand.matching_skills?.map((s, i) => (
                          <span key={i} className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>

                    {cand.missing_skills && cand.missing_skills.length > 0 && (
                      <div>
                        <span className="text-xs font-semibold text-slate-300 block mb-1">
                          Missing Skills ({cand.missing_skills?.length || 0}):
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {cand.missing_skills.slice(0, 6).map((s, i) => (
                            <span key={i} className="px-2 py-0.5 rounded text-[10px] font-medium bg-rose-500/10 text-rose-300 border border-rose-500/20">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs">
                      <span className="text-slate-400">Document Integrity:</span>
                      <span className="font-bold text-slate-200">
                        {cand.document_integrity?.integrity_score ?? 100}% (
                        {cand.document_integrity?.status === "requires_review" ? "Review" : "Normal"})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-white/[0.06] bg-white/[0.02] flex items-center justify-between">
              <span className="text-xs text-slate-500">Screening insights based on verified resume extractions</span>
              <button
                onClick={() => setShowCompareModal(false)}
                className="px-4 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] text-white text-xs font-semibold border border-white/[0.08] cursor-pointer"
              >
                Close Comparison
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Skill Learning Modal */}
      {selectedSkillForModal && (
        <SkillModal
          skill={selectedSkillForModal}
          onClose={() => setSelectedSkillForModal(null)}
          apiBaseUrl={API}
        />
      )}

      {/* Interactive PDF Evaluation Report Preview Modal */}
      {pdfPreviewModal && (
        <PdfViewerModal
          pdfUrl={pdfPreviewModal.url}
          fileName={pdfPreviewModal.fileName}
          candidateName={result?.candidate_filename || "Candidate"}
          jobTitle={jobTitle || "Target Position"}
          onClose={closePdfModal}
          onDownload={downloadCurrentPdf}
        />
      )}

      {/* Modern SaaS Footer */}
      <footer className="mt-16 border-t border-white/[0.06] bg-[#070a11] py-6 text-center text-xs text-slate-500">
        <p>CareerPulse AI • Sentence-Transformers Semantic Embeddings + TF-IDF + spaCy NLP + Multi-Provider AI Advisor + Document Integrity Engine</p>
      </footer>
    </div>
  )
}