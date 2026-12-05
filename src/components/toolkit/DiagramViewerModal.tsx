import React, { useEffect, useState } from 'react';
import { ToolkitDiagram } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { getAuthToken } from '../../services/api';
import { ToolkitDiagramSvg } from './ToolkitDiagramSvg';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Bookmark,
  Contrast,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  BookOpen
} from 'lucide-react';

interface DiagramViewerModalProps {
  diagram: ToolkitDiagram | null;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onClose: () => void;
  onPracticeTopic?: (topic: string) => void;
  onOpenCourse?: (courseId: string) => void;
}

export const DiagramViewerModal: React.FC<DiagramViewerModalProps> = ({
  diagram,
  isBookmarked,
  onToggleBookmark,
  onClose,
  onPracticeTopic,
  onOpenCourse
}) => {
  const { t } = useLanguage();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [fullscreen, setFullscreen] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setResolvedUrl(null);
    if (!diagram) return;
    if (diagram.imageUrl || diagram.imageAssetId) {
      const token = getAuthToken();
      fetch(`/api/content/signed-access?type=toolkit_diagram&id=${encodeURIComponent(diagram.id)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      })
        .then(r => (r.ok ? r.json() : null))
        .then(d => {
          if (d?.url) setResolvedUrl(d.url);
        })
        .catch(() => {});
    }
  }, [diagram?.id]);

  useEffect(() => {
    if (!diagram) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [diagram, onClose]);

  if (!diagram) return null;

  const title = t(diagram.titleBn || diagram.title, diagram.title);
  const caption = t(diagram.captionBn || diagram.caption, diagram.caption);
  const altText = t(diagram.altTextBn || diagram.altText, diagram.altText);
  const textExplanation = t(diagram.textExplanationBn || diagram.textExplanation, diagram.textExplanation);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col overflow-hidden ${
          fullscreen ? 'w-full h-full rounded-none' : 'w-full max-w-4xl max-h-[92vh] rounded-2xl'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933]">
              {diagram.subject} · {t(diagram.chapterBn || diagram.chapter, diagram.chapter)}
            </p>
            <h3 className="text-sm sm:text-base font-black text-neutral-900 dark:text-white truncate">{title}</h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleBookmark}
              aria-label={isBookmarked ? t('বুকমার্ক সরান', 'Remove Bookmark') : t('বুকমার্ক করুন', 'Bookmark')}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                isBookmarked
                  ? 'bg-[#FF9933] text-black border-[#FF9933]'
                  : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              <span className="hidden sm:inline">{isBookmarked ? t('সংরক্ষিত', 'Saved') : t('সেভ', 'Save')}</span>
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(f => !f)}
              aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              className="min-h-[40px] min-w-[40px] rounded-xl border border-neutral-300 dark:border-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-200"
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close diagram viewer"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Viewer Controls Toolbar */}
        <div className="px-4 py-2 bg-neutral-50 dark:bg-neutral-950 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom(z => Math.max(0.75, +(z - 0.25).toFixed(2)))}
              aria-label="Zoom out"
              className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center gap-1 font-bold"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono font-bold tabular-nums px-2 text-neutral-700 dark:text-neutral-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom(z => Math.min(3, +(z + 0.25).toFixed(2)))}
              aria-label="Zoom in"
              className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center gap-1 font-bold"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset zoom and pan"
              className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center gap-1 font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('রিসেট', 'Reset')}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPan(p => ({ ...p, x: p.x + 30 }))}
                aria-label="Pan left"
                className="min-h-[32px] min-w-[32px] rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPan(p => ({ ...p, y: p.y + 30 }))}
                aria-label="Pan up"
                className="min-h-[32px] min-w-[32px] rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPan(p => ({ ...p, y: p.y - 30 }))}
                aria-label="Pan down"
                className="min-h-[32px] min-w-[32px] rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPan(p => ({ ...p, x: p.x - 30 }))}
                aria-label="Pan right"
                className="min-h-[32px] min-w-[32px] rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setHighContrast(h => !h)}
              className={`min-h-[36px] px-3 rounded-lg border font-bold flex items-center gap-1.5 ${
                highContrast
                  ? 'bg-neutral-900 text-[#FF9933] border-[#FF9933]'
                  : 'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
              }`}
            >
              <Contrast className="w-3.5 h-3.5" />
              <span>{t('হাই কন্ট্রাস্ট', 'High Contrast')}</span>
            </button>
          </div>
        </div>

        {/* Canvas + Explanation Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div
            className="w-full h-72 sm:h-96 rounded-2xl bg-slate-950 border border-neutral-800 overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
            onMouseDown={e => {
              setDragging(true);
              setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            }}
            onMouseMove={e => {
              if (!dragging) return;
              setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => setDragging(false)}
          >
            <div
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transition: dragging ? 'none' : 'transform 150ms ease' }}
              className="w-full max-w-2xl p-2"
            >
              {resolvedUrl ? (
                <img src={resolvedUrl} alt={altText} className="w-full h-auto max-h-80 object-contain rounded-xl mx-auto" />
              ) : (
                <ToolkitDiagramSvg
                  templateKey={diagram.svgTemplateKey}
                  title={title}
                  altText={altText}
                  highContrast={highContrast}
                />
              )}
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-bold text-neutral-700 dark:text-neutral-300">{caption}</p>
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-1.5">
              <p className="text-[11px] font-black uppercase tracking-wider text-[#FF9933]">
                {t('পূর্ণ পাঠ্য ব্যাখ্যা (স্ক্রিন-রিডার ও অধ্যয়ন সহায়ক)', 'Text Explanation & Accessibility Transcript')}
              </p>
              <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-200 leading-relaxed">
                {textExplanation}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {onPracticeTopic && (
                <button
                  type="button"
                  onClick={() => {
                    onPracticeTopic(diagram.links?.practiceTopic || diagram.topic);
                    onClose();
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>{t('এই বিষয়ে প্রশ্ন অনুশীলন করুন', 'Practice Related Questions')}</span>
                </button>
              )}
              {onOpenCourse && diagram.links?.courseIds && diagram.links.courseIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenCourse(diagram.links!.courseIds![0]);
                    onClose();
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5"
                >
                  <BookOpen className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('সংশ্লিষ্ট কোর্স দেখুন', 'Open Linked Course')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
