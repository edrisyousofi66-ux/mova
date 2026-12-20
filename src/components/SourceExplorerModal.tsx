import { useMemo, useState } from 'react';
import { X, Download, Copy, Check, Search, FileCode2 } from 'lucide-react';
import {
  MOVA_SOURCE_FILES,
  MOVA_ZIP_SIZE_BYTES,
  MOVA_ZIP_URL,
} from '../data/movaSourceBundle';
import { formatBytes } from '../utils/mediaUtils';

interface SourceExplorerModalProps {
  onClose: () => void;
}

export function SourceExplorerModal({ onClose }: SourceExplorerModalProps) {
  const [query, setQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState(MOVA_SOURCE_FILES[0]?.path ?? '');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MOVA_SOURCE_FILES;
    return MOVA_SOURCE_FILES.filter((f) => f.path.toLowerCase().includes(q));
  }, [query]);

  const activeFile =
    MOVA_SOURCE_FILES.find((f) => f.path === selectedPath) ?? filtered[0] ?? MOVA_SOURCE_FILES[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div className="flex h-[86vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#262C3D] bg-[#13161F] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#262C3D] px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-white">
              MOVA Phase 1 — Native Windows C++17 / Qt 6 / QML / CMake / SQLite Codebase
            </h2>
            <p className="text-xs text-[#94A3B8]">
              {MOVA_SOURCE_FILES.length} source files · Ready for MSVC 2022 / MinGW + Qt 6.5+ on Windows 10/11 64-bit · Created by EDRIS YOUSOFI
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href={MOVA_ZIP_URL}
              download="MOVA-Phase1-Windows-Qt6.zip"
              className="flex h-9 items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download ZIP ({formatBytes(MOVA_ZIP_SIZE_BYTES)})</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close explorer"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#262C3D] bg-[#1A1E2B] text-[#94A3B8] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body Split */}
        <div className="flex min-h-0 flex-1">
          {/* File Tree */}
          <div className="flex w-72 shrink-0 flex-col border-r border-[#262C3D] bg-[#0B0D12]">
            <div className="p-2.5 border-b border-[#262C3D]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter files..."
                  className="h-8 w-full rounded-md border border-[#262C3D] bg-[#13161F] pl-8 pr-2.5 text-xs text-white outline-none focus:border-[#8B5CF6]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
              {filtered.map((f) => {
                const isSelected = activeFile?.path === f.path;
                return (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setSelectedPath(f.path)}
                    className={`flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-mono text-[11px] transition-colors ${
                      isSelected
                        ? 'bg-[#8B5CF6]/20 text-[#38BDF8]'
                        : 'text-[#94A3B8] hover:bg-[#13161F] hover:text-white'
                    }`}
                  >
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    <span className="truncate">{f.path.replace(/^MOVA\//, '')}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Code Viewer */}
          <div className="flex min-w-0 flex-1 flex-col bg-[#0B0D12]">
            {activeFile && (
              <>
                <div className="flex items-center justify-between border-b border-[#262C3D] bg-[#13161F] px-4 py-2">
                  <div className="flex items-center gap-3 font-mono text-xs text-[#E2E8F0]">
                    <span>{activeFile.path}</span>
                    <span className="text-[#64748B]">·</span>
                    <span className="text-[#64748B]">{activeFile.lines} lines</span>
                    <span className="text-[#64748B]">·</span>
                    <span className="text-[#64748B]">{formatBytes(activeFile.size)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-[#262C3D] bg-[#1A1E2B] px-2.5 text-[11px] font-medium text-[#CBD5E1] hover:text-white"
                  >
                    {copied ? <Check className="h-3 w-3 text-[#10B981]" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <pre className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-[#CBD5E1]">
                  <code>{activeFile.content}</code>
                </pre>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
