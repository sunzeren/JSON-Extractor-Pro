import React, { useState, useRef, useMemo, useEffect } from 'react';
import { scanForCandidates, extractJsonAtPosition } from './utils/jsonScanner';
import { ExtractedJson, JsonCandidate } from './types';
import SideJsonPanel from './components/FloatingJsonWindow';
import { Braces, Zap, Layers, Trash2, MousePointerClick, FileText } from 'lucide-react';

function App() {
  const [inputText, setInputText] = useState('');
  const [extractedData, setExtractedData] = useState<ExtractedJson | undefined>(undefined);
  const [rawCandidate, setRawCandidate] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  // Sync scroll and handle window resize to ensure alignment
  useEffect(() => {
    const sync = () => {
      if (textareaRef.current && backdropRef.current) {
        backdropRef.current.scrollTop = textareaRef.current.scrollTop;
        backdropRef.current.scrollLeft = textareaRef.current.scrollLeft;
      }
    };
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  const candidates: JsonCandidate[] = useMemo(() => {
    if (!inputText) return [];
    return scanForCandidates(inputText);
  }, [inputText]);

  const handleInteraction = () => {
    if (!textareaRef.current) return;
    
    const cursorIndex = textareaRef.current.selectionStart;
    const result = extractJsonAtPosition(candidates, cursorIndex);

    if (result.success && result.data) {
      setExtractedData(result.data);
      setRawCandidate(undefined);
      setError(undefined);
    } else if (result.candidateRaw) {
      setExtractedData(undefined);
      setRawCandidate(result.candidateRaw);
      setError(result.error);
    } else {
      setExtractedData(undefined);
      setRawCandidate(undefined);
      setError(undefined);
    }
  };

  const handleReparseSuccess = (newJsonString: string) => {
    try {
      const obj = JSON.parse(newJsonString);
      setExtractedData({
        object: obj,
        formatted: JSON.stringify(obj, null, 2),
        compact: JSON.stringify(obj),
        raw: newJsonString,
        startIndex: 0, 
        endIndex: 0,
        isUnescaped: false
      });
      setRawCandidate(undefined);
      setError(undefined);
    } catch (e) {
      alert("AI 返回的内容仍然无法解析为 JSON。");
    }
  };

  const handleClear = () => {
    setInputText('');
    setExtractedData(undefined);
    setRawCandidate(undefined);
    setError(undefined);
  };

  const handleScroll = () => {
    if (textareaRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = textareaRef.current.scrollTop;
      backdropRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  const highlightHTML = useMemo(() => {
    if (!extractedData && !rawCandidate) return null;
    
    const start = extractedData ? extractedData.startIndex : 0;
    const end = extractedData ? extractedData.endIndex : 0;
    
    if (start === end) return null;

    const before = inputText.substring(0, start);
    const highlight = inputText.substring(start, end);
    const after = inputText.substring(end);

    const escape = (str: string) => str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    return (
      <>
        {escape(before)}
        <span className="bg-indigo-600/15 ring-1 ring-indigo-500/30 rounded-sm">
          {escape(highlight)}
        </span>
        {escape(after)}
      </>
    );
  }, [inputText, extractedData, rawCandidate]);

  // Shared typography and layout classes for perfect alignment
  const sharedTextClasses = "absolute inset-0 p-6 font-mono text-[13px] leading-[22px] whitespace-pre-wrap break-all border-none outline-none m-0";

  return (
    <div className="flex flex-col h-screen bg-[#f8fafc] text-slate-800 overflow-hidden font-sans selection:bg-indigo-100">
      {/* Header */}
      <header className="flex-none h-14 bg-white border-b border-slate-200 flex items-center px-6 justify-between z-20 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-1.5 rounded-lg shadow-sm shadow-indigo-200">
            <Braces className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-lg font-bold text-slate-800 tracking-tight">
            JSON Extractor Pro
          </h1>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500 font-medium">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 rounded-full border border-slate-200">
            <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span className="text-slate-600 font-mono">TRIPLE-PASS SCANNER ACTIVE</span>
          </div>
        </div>
      </header>

      {/* Main Split Layout */}
      <div className="flex-1 flex overflow-hidden relative divide-x divide-slate-200">
        
        {/* Left Pane: Source Input */}
        <div className="w-1/2 relative flex flex-col bg-[#fcfdfe]">
          <div className="flex-none flex justify-between items-center px-4 py-2 bg-white border-b border-slate-200 text-[11px] text-slate-400 uppercase tracking-wider font-bold">
             <div className="flex items-center gap-2">
               <Layers className="w-3.5 h-3.5 text-indigo-500" />
               <span>Source Logs</span>
             </div>
             {inputText && (
               <button onClick={handleClear} className="flex items-center gap-1 hover:text-red-600 transition-colors group px-2 py-1 hover:bg-red-50 rounded">
                 <Trash2 className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" /> Clear
               </button>
             )}
          </div>

          <div className="flex-1 relative overflow-hidden group">
            {/* Backdrop Highlight Layer - Exactly matched with Textarea */}
            <div 
              ref={backdropRef}
              className={`${sharedTextClasses} pointer-events-none text-transparent overflow-y-auto scrollbar-hide`}
              aria-hidden="true"
              style={{ boxSizing: 'border-box' }}
            >
               {highlightHTML}
            </div>

            {/* Foreground Textarea */}
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onScroll={handleScroll}
              onClick={handleInteraction}
              onKeyUp={handleInteraction} // Handle arrow keys
              placeholder=""
              className={`${sharedTextClasses} bg-transparent text-slate-700 z-10 resize-none overflow-y-auto`}
              spellCheck={false}
              style={{ boxSizing: 'border-box', WebkitTextFillColor: 'initial' }}
            />
            
            {/* Empty State */}
            {!inputText && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
                <div className="text-center space-y-4 max-w-sm px-6">
                    <div className="flex items-center justify-center w-16 h-16 mx-auto bg-white rounded-2xl border border-slate-100 shadow-xl shadow-slate-200/50">
                      <FileText className="w-8 h-8 text-indigo-500" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-slate-700 text-lg font-bold">粘贴任意包含 JSON 的日志</h3>
                      <p className="text-slate-400 text-sm">
                        点击文本中的 JSON 片段（如 client、params）
                        <br/>
                        算法会自动识别转义结构并提取
                      </p>
                    </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: JSON Viewer */}
        <div className="w-1/2 flex flex-col bg-white relative z-10 shadow-[-4px_0_24px_rgba(0,0,0,0.02)]">
          <SideJsonPanel 
            data={extractedData}
            rawCandidate={rawCandidate}
            error={error}
            onClose={() => {
              setExtractedData(undefined);
              setRawCandidate(undefined);
              setError(undefined);
            }}
            onSuccessReparse={handleReparseSuccess}
          />
        </div>
      </div>

      {/* Footer */}
      <footer className="flex-none bg-white border-t border-slate-200 px-6 py-2 text-[11px] text-slate-400 flex justify-between items-center select-none">
        <div className="flex gap-6 font-mono">
           <span>Detecting: <strong className="text-indigo-600">{candidates.length}</strong> structures</span>
           <span>Mode: <strong className="text-slate-600">High Precision</strong></span>
        </div>
        <div className="flex gap-4">
           <span className="flex items-center gap-1.5"><MousePointerClick className="w-3 h-3 text-indigo-500" /> Click to extract</span>
        </div>
      </footer>
    </div>
  );
}

export default App;