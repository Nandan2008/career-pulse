import React, { useEffect, useRef } from "react"
import { Download, ExternalLink, Printer, X, FileText, CheckCircle2 } from "lucide-react"

export default function PdfViewerModal({
  pdfUrl,
  fileName,
  candidateName,
  jobTitle,
  onClose,
  onDownload
}) {
  const iframeRef = useRef(null)

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  const handlePrint = () => {
    try {
      if (iframeRef.current && iframeRef.current.contentWindow) {
        iframeRef.current.contentWindow.focus()
        iframeRef.current.contentWindow.print()
      } else {
        window.open(pdfUrl, "_blank")
      }
    } catch {
      window.open(pdfUrl, "_blank")
    }
  }

  const handleOpenNewTab = () => {
    window.open(pdfUrl, "_blank")
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-5xl h-[92vh] flex flex-col rounded-2xl bg-[#090d18] border border-white/[0.12] shadow-2xl shadow-indigo-950/50 overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/[0.08] bg-[#0d1322]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <FileText size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-white text-sm sm:text-base">
                  PDF Evaluation Report
                </h3>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                  <CheckCircle2 size={10} />
                  Ready
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate max-w-xs sm:max-w-md">
                {candidateName ? <span className="text-slate-200 font-medium">{candidateName}</span> : "Candidate"}
                {jobTitle && (
                  <>
                    {" "}• Target Role: <span className="text-indigo-300 font-medium">{jobTitle}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenNewTab}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-slate-200 border border-white/[0.09] transition-all cursor-pointer active:scale-95"
              title="Open PDF report in a new browser tab"
            >
              <ExternalLink size={13} className="text-indigo-400" />
              <span className="hidden sm:inline">Open in Tab</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-slate-200 border border-white/[0.09] transition-all cursor-pointer active:scale-95"
              title="Print PDF report"
            >
              <Printer size={13} className="text-cyan-400" />
              <span className="hidden sm:inline">Print</span>
            </button>

            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-md shadow-indigo-600/30 transition-all cursor-pointer active:scale-95"
              title="Download PDF to computer"
            >
              <Download size={13} />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors ml-1 cursor-pointer"
              title="Close Preview (Esc)"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Embedded PDF Viewer */}
        <div className="flex-1 w-full bg-[#151b2b] p-2 sm:p-4 flex items-center justify-center overflow-hidden">
          <iframe
            ref={iframeRef}
            src={pdfUrl}
            className="w-full h-full rounded-xl bg-white shadow-2xl border border-white/10"
            title="CareerPulse AI PDF Report Preview"
          />
        </div>

        {/* Footer info bar */}
        <div className="px-5 py-2.5 bg-[#090d18] border-t border-white/[0.06] flex items-center justify-between text-[11px] text-slate-400">
          <span className="truncate max-w-sm font-mono text-slate-500">
            {fileName || "CareerPulse_Evaluation_Report.pdf"}
          </span>
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline">💡 Use your mouse wheel or browser controls inside to zoom & scroll</span>
            <button
              type="button"
              onClick={onClose}
              className="text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer"
            >
              Done Previewing
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
