import React, { useState, useMemo } from 'react';
import { Copy, X, Wand2, Check, AlertTriangle, FileJson, Code2, Text, MousePointer2, AlignLeft, AlignJustify } from 'lucide-react';
import { ExtractedJson, ViewMode } from '../types';
import { repairJsonWithGemini } from '../services/geminiService';

interface Props {
  data?: ExtractedJson;
  rawCandidate?: string;
  error?: string;
  onClose: () => void;
  onSuccessReparse: (newJson: string) => void;
}

const SideJsonPanel: React.FC<Props> = ({ data, rawCandidate, error, onClose, onSuccessReparse }) => {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.FORMATTED);
  const [isRepairing, setIsRepairing] = useState(false);
  const [repairError, setRepairError] = useState<string | null>(null);

  // Determine content content based on mode
  const displayContent = useMemo(() => {
    if (data) {
      if (viewMode === ViewMode.FORMATTED) return data.formatted;
      if (viewMode === ViewMode.COMPACT) return data.compact;
      return data.raw;
    }
    return rawCandidate || "";
  }, [data, viewMode, rawCandidate]);

  const handleCopy = () => {
    navigator.clipboard.writeText(displayContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRepair = async () => {
    if (!rawCandidate && !data) return;
    setIsRepairing(true);
    setRepairError(null);
    try {
      const input = rawCandidate || data?.raw || "";
      const repaired = await repairJsonWithGemini(input);
      onSuccessReparse(repaired);
    } catch (e: any) {
      setRepairError(e.message || "修复失败");
    } finally {
      setIsRepairing(false);
    }
  };

  // Syntax Highlighting for JSON
  const highlightedContent = useMemo(() => {
    if (viewMode === ViewMode.RAW) {
        // No highlighting for raw text, but escape HTML
        return displayContent.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    const escape = (str: string) => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    
    // Updated Regex for Light Theme Colors (Red Keys, Blue Values)
    return displayContent.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, (match) => {
        let cls = 'text-blue-600'; // Default: Numbers/Values are Blue
        if (/^"/.test(match)) {
            if (/:$/.test(match)) {
                cls = 'text-red-500 font-medium'; // Key: Red
            } else {
                cls = 'text-blue-600'; // String Value: Blue
            }
        } else if (/true|false/.test(match)) {
            cls = 'text-purple-600 font-semibold'; // Boolean
        } else if (/null/.test(match)) {
            cls = 'text-slate-500 italic'; // Null
        }
        return `<span class="${cls}">${escape(match)}</span>`;
    });
  }, [displayContent, viewMode]);

  const isErrorState = !data && !!error;
  const isIdle = !data && !rawCandidate && !error;

  // Empty State View
  if (isIdle) {
    return (
      <div className="flex flex-col h-full w-full bg-white border-l border-slate-200 shadow-xl">
        <div className="flex items-center justify-between px-5 py-3 bg-white border-b border-slate-100 select-none">
          <div className="flex items-center gap-2.5">
            <div className="p-1 bg-slate-100 rounded">
                <FileJson className="w-4 h-4 text-slate-400" />
            </div>
            <span className="font-medium text-slate-500 text-sm">JSON Preview</span>
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 select-none bg-slate-50/30">
           <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mb-6 border border-slate-100 shadow-sm animate-pulse-slow">
              <MousePointer2 className="w-8 h-8 text-slate-300 ml-1" />
           </div>
           <h3 className="text-slate-600 font-medium mb-2 text-base">Select JSON to Extract</h3>
           <p className="text-center text-sm max-w-[240px] leading-relaxed text-slate-400">
             Click anywhere on the left panel. We'll auto-detect and format the underlying JSON structure.
           </p>
        </div>
      </div>
    );
  }

  // Active State View
  return (
    <div className="flex flex-col h-full w-full animate-in fade-in duration-300 bg-white border-l border-slate-200 shadow-2xl z-30">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 bg-white border-b border-slate-100 select-none">
        <div className="flex items-center gap-3">
          {isErrorState ? (
              <div className="p-1.5 bg-red-50 rounded-md">
                 <AlertTriangle className="w-5 h-5 text-red-500" />
              </div>
          ) : (
              <div className="p-1.5 bg-blue-50 rounded-md">
                 <FileJson className="w-5 h-5 text-blue-600" />
              </div>
          )}
          <div>
            <div className="font-bold text-slate-800 text-sm leading-none flex items-center gap-2">
              {isErrorState ? "Parsing Error" : "Extracted JSON"}
              {data?.isUnescaped && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-indigo-50 text-indigo-600 rounded border border-indigo-100 uppercase tracking-wider">
                  Auto-Unescaped
                </span>
              )}
            </div>
            {data && (
               <div className="text-[10px] text-slate-400 mt-1 font-mono flex items-center gap-2">
                 <span>{data.object ? Object.keys(data.object).length : 0} keys</span>
                 <span className="w-0.5 h-2 bg-slate-200"></span>
                 <span>{data.formatted.length} chars</span>
               </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-50/80 border-b border-slate-200 backdrop-blur-sm">
          <div className="flex bg-slate-200/50 p-0.5 rounded-lg border border-slate-200/50">
             <button
               onClick={() => setViewMode(ViewMode.FORMATTED)}
               disabled={isErrorState}
               className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${viewMode === ViewMode.FORMATTED && !isErrorState ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 disabled:opacity-30'}`}
               title="Format (Prettify)"
             >
               <AlignLeft className="w-3.5 h-3.5" /> Pretty
             </button>
             <button
               onClick={() => setViewMode(ViewMode.COMPACT)}
               disabled={isErrorState}
               className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${viewMode === ViewMode.COMPACT && !isErrorState ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 disabled:opacity-30'}`}
               title="Compact (Single Line)"
             >
               <AlignJustify className="w-3.5 h-3.5" /> Compact
             </button>
             <button
               onClick={() => setViewMode(ViewMode.RAW)}
               disabled={isErrorState}
               className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${viewMode === ViewMode.RAW && !isErrorState ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 disabled:opacity-30'}`}
               title="Original Raw Source"
             >
               <Text className="w-3.5 h-3.5" /> Raw
             </button>
          </div>

          <div className="flex gap-2">
            {(isErrorState || data) && (
              <button
                onClick={handleRepair}
                disabled={isRepairing}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 hover:text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-200/50 rounded-md transition-all shadow-sm"
              >
                {isRepairing ? <div className="w-3 h-3 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                {isRepairing ? "Fixing..." : "AI Fix"}
              </button>
            )}
            
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 border border-slate-900 rounded-md transition-all shadow-sm active:scale-95"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-auto relative group bg-white p-6">
         <pre className={`font-mono text-sm leading-6 whitespace-pre-wrap break-words text-slate-800 ${viewMode === ViewMode.COMPACT ? 'break-all' : ''}`}>
             <code dangerouslySetInnerHTML={{ __html: highlightedContent }} />
         </pre>

        {/* Error Overlay */}
        {isErrorState && (
          <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[90%] p-4 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl shadow-lg animate-in zoom-in-95 duration-200">
            <div className="flex gap-3">
              <AlertTriangle className="w-6 h-6 shrink-0 text-red-500" />
              <div className="flex-1">
                <p className="font-bold text-slate-800 mb-1">Extraction Failed</p>
                <p className="text-xs text-slate-600 leading-relaxed mb-3">
                  We found a structure, but it's not valid JSON. It might be truncated, python-dict style, or use single quotes.
                </p>
                <div className="bg-white p-2 rounded border border-red-100 text-xs font-mono text-red-500 break-all">
                  {error}
                </div>
                <button onClick={handleRepair} className="mt-3 text-xs bg-red-100 hover:bg-red-200 text-red-700 px-3 py-1.5 rounded-md font-medium transition-colors">
                   Attempt AI Repair
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast */}
        {repairError && (
           <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-full shadow-xl whitespace-nowrap animate-in fade-in slide-in-from-bottom-2">
             {repairError}
           </div>
        )}
      </div>
    </div>
  );
};

export default SideJsonPanel;