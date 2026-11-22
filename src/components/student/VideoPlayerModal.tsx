import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { RecordedClass, StudentProgress } from '../../types';
import {
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  CheckCircle2,
  FileText,
  Download,
  Bookmark,
  Lock,
  RefreshCw
} from 'lucide-react';

interface VideoPlayerModalProps {
  recordedClass: RecordedClass;
  onClose: () => void;
  onMarkCompleted?: () => void;
  initialPositionSeconds?: number;
  platform?: 'web' | 'mobile';
  onProgressSaved?: (progress: StudentProgress) => void;
}

function getYoutubeEmbed(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}?rel=0`;
      if (parsed.pathname.startsWith('/embed/')) return url;
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.replace('/', '').trim();
      if (id) return `https://www.youtube.com/embed/${id}?rel=0`;
    }
  } catch {
    return null;
  }
  return null;
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  recordedClass,
  onClose,
  onMarkCompleted,
  initialPositionSeconds,
  platform = 'web',
  onProgressSaved
}) => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const normalizedPlatform: 'web' | 'mobile' = platform === 'mobile' ? 'mobile' : 'web';
  const videoRef = useRef<HTMLVideoElement>(null);
  const completedSyncedRef = useRef(false);
  const lastSavedPosRef = useRef(0);

  const [resolvedUrl, setResolvedUrl] = useState<string>(recordedClass.videoUrl || '');
  const [resolving, setResolving] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [resumePos, setResumePos] = useState<number>(initialPositionSeconds || 0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [activeTab, setActiveTab] = useState<'notes' | 'summary'>('notes');
  const [notesText, setNotesText] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setResolving(true);
      setAccessError(null);
      try {
        const res = await api.getSignedContentUrl({
          type: 'recording',
          id: recordedClass.id,
          courseId: recordedClass.courseId
        });
        if (!cancelled) {
          setResolvedUrl(res.url || recordedClass.videoUrl || '');
        }
      } catch (err) {
        if (!cancelled) {
          const apiErr = err as Error & { status?: number };
          if (apiErr.status === 403) {
            setAccessError(apiErr.message || t('এই রেকর্ডিং দেখার জন্য সক্রিয় এনরোলমেন্ট প্রয়োজন।', 'Active enrollment required to watch this recording.'));
          } else {
            setResolvedUrl(recordedClass.videoUrl || '');
          }
        }
      } finally {
        if (!cancelled) setResolving(false);
      }

      if (initialPositionSeconds === undefined && user?.id) {
        try {
          const prog = await api.getProgress(user.id);
          if (!cancelled) {
            if (prog.completedRecordingIds?.includes(recordedClass.id)) {
              setIsCompleted(true);
              completedSyncedRef.current = true;
            }
            const pos = prog.videoPositions?.[recordedClass.id];
            if (typeof pos === 'number' && pos > 0) setResumePos(pos);
          }
        } catch {
          // ignore
        }
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [recordedClass.id, recordedClass.courseId]);

  const syncProgress = async (pos: number, completedFlag?: boolean) => {
    if (!user?.id) return;
    try {
      const updated = await api.saveProgress({
        studentId: user.id,
        recordingId: recordedClass.id,
        courseId: recordedClass.courseId,
        completed: completedFlag,
        positionSeconds: Math.floor(pos),
        lessonTitle: lang === 'bn' ? recordedClass.titleBn || recordedClass.title : recordedClass.title,
        platform: normalizedPlatform
      });
      onProgressSaved?.(updated);
    } catch {
      // silent telemetry error
    }
  };

  const persistCompletion = async () => {
    setIsCompleted(true);
    if (completedSyncedRef.current) return;
    completedSyncedRef.current = true;
    try {
      await syncProgress(videoRef.current?.currentTime || currentTime || 0, true);
      onMarkCompleted?.();
    } catch (err) {
      console.warn('Could not sync video completion progress', err);
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const changeSpeed = (speed: number) => {
    setPlaybackRate(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const tNow = videoRef.current.currentTime;
      setCurrentTime(tNow);
      if (videoRef.current.duration) {
        setDuration(videoRef.current.duration);
        if (tNow / videoRef.current.duration > 0.9) {
          persistCompletion();
        }
      }
      if (Math.abs(tNow - lastSavedPosRef.current) >= 5) {
        lastSavedPosRef.current = tNow;
        syncProgress(tNow);
      }
    }
  };

  const handleBookmarkTimestamp = async () => {
    if (!user?.id) {
      showToast(t('বুকমার্ক সংরক্ষণ করতে লগইন করুন।', 'Sign in to bookmark timestamps.'));
      return;
    }
    const ts = Math.floor(videoRef.current?.currentTime || currentTime || 0);
    try {
      const updated = await api.saveProgress({
        studentId: user.id,
        recordingId: recordedClass.id,
        courseId: recordedClass.courseId,
        platform: normalizedPlatform,
        bookmarkAction: 'add',
        bookmark: {
          itemType: 'recording',
          itemId: recordedClass.id,
          courseId: recordedClass.courseId,
          title: `${recordedClass.titleBn || recordedClass.title} @ ${formatTime(ts)}`,
          timestampSeconds: ts
        }
      });
      onProgressSaved?.(updated);
      showToast(t(`${formatTime(ts)} সময়ে বুকমার্ক সংরক্ষিত হয়েছে!`, `Bookmarked at ${formatTime(ts)}!`));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bookmark failed');
    }
  };

  const handleCloseWithSync = () => {
    if (videoRef.current && videoRef.current.currentTime > 1) {
      syncProgress(videoRef.current.currentTime);
    }
    onClose();
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const toggleFullscreen = () => {
    if (videoRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        videoRef.current.requestFullscreen();
      }
    }
  };

  const handleDownloadHandout = () => {
    const content = [
      `PHYSICS FORWARD — Lecture Handout & Notes`,
      `Title: ${recordedClass.titleBn || recordedClass.title}`,
      `Subject: ${recordedClass.subject}`,
      `Chapter: ${recordedClass.chapterBn || recordedClass.chapter}`,
      `Duration: ${recordedClass.durationMinutes} mins`,
      '',
      `Summary:`,
      recordedClass.summaryBn || 'Conceptual Physics Lecture Notes',
      notesText ? `\nMy Notes:\n${notesText}` : ''
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(recordedClass.title || 'lecture-handout').replace(/[^a-z0-9]+/gi, '_').toLowerCase()}_notes.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(t('লেকচার নোটস ডাউনলোড শুরু হয়েছে!', 'Lecture handout download started!'));
  };

  const ytEmbed = resolvedUrl ? getYoutubeEmbed(resolvedUrl) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="bg-neutral-900 text-white rounded-2xl w-full max-w-5xl overflow-hidden shadow-2xl border border-neutral-800 flex flex-col max-h-[95vh] relative">
        {/* Top bar */}
        <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
            <span className="text-xs font-bold uppercase tracking-wider text-[#FF9933]">
              {recordedClass.subject} • {recordedClass.chapterBn || recordedClass.chapter}
            </span>
          </div>
          <button
            onClick={handleCloseWithSync}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Stage + Side Resources */}
        <div className="grid grid-cols-1 lg:grid-cols-3 flex-1 overflow-y-auto">
          {/* Main Video View */}
          <div className="lg:col-span-2 bg-black flex flex-col justify-center relative group">
            {resolving ? (
              <div className="aspect-video flex flex-col items-center justify-center gap-2 text-xs text-neutral-400">
                <RefreshCw className="w-6 h-6 animate-spin text-[#FF9933]" />
                <span>{t('ভিডিও স্ট্রিম লোড হচ্ছে...', 'Preparing secure video stream...')}</span>
              </div>
            ) : accessError ? (
              <div className="aspect-video flex flex-col items-center justify-center p-6 text-center space-y-3">
                <Lock className="w-10 h-10 text-[#FF9933]" />
                <p className="text-sm font-bold text-white">{t('অ্যাক্সেস সীমাবদ্ধ', 'Access Restricted')}</p>
                <p className="text-xs text-neutral-400 max-w-md">{accessError}</p>
              </div>
            ) : ytEmbed ? (
              <iframe
                src={ytEmbed}
                title={recordedClass.title}
                className="w-full aspect-video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                ref={videoRef}
                src={resolvedUrl}
                poster={recordedClass.thumbnail || undefined}
                muted={isMuted}
                onLoadedMetadata={() => {
                  if (videoRef.current) {
                    setDuration(videoRef.current.duration || 0);
                    if (resumePos > 3 && resumePos < (videoRef.current.duration || Infinity) - 2) {
                      videoRef.current.currentTime = resumePos;
                      setCurrentTime(resumePos);
                    }
                  }
                }}
                onTimeUpdate={handleTimeUpdate}
                onPause={() => {
                  setIsPlaying(false);
                  if (videoRef.current) syncProgress(videoRef.current.currentTime);
                }}
                onPlay={() => setIsPlaying(true)}
                className="w-full aspect-video object-cover bg-black"
                onClick={togglePlay}
              />
            )}

            {/* Custom Control Overlay */}
            <div className="p-3 bg-neutral-950/90 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                {!ytEmbed && !accessError && (
                  <>
                    <button
                      onClick={togglePlay}
                      className="p-2 rounded-lg bg-[#FF9933] text-black font-bold hover:bg-[#ffaa55]"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>

                    <div className="flex items-center gap-1.5 text-neutral-300 font-mono tabular-nums">
                      <span>{formatTime(currentTime)}</span>
                      <span>/</span>
                      <span>{formatTime(duration || recordedClass.durationMinutes * 60)}</span>
                    </div>
                  </>
                )}

                <button
                  onClick={handleBookmarkTimestamp}
                  className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-bold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Bookmark className="w-3.5 h-3.5 text-[#FF9933]" />
                  <span>{t('বুকমার্ক', 'Bookmark')}</span>
                </button>
              </div>

              {/* Speed controls */}
              {!ytEmbed && !accessError && (
                <div className="flex items-center gap-2">
                  <span className="text-neutral-400 text-[11px]">{t('গতি:', 'Speed:')}</span>
                  {[0.75, 1, 1.25, 1.5, 2].map(rate => (
                    <button
                      key={rate}
                      onClick={() => changeSpeed(rate)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono ${
                        playbackRate === rate
                          ? 'bg-[#FF9933] text-black'
                          : 'bg-neutral-800 text-neutral-400 hover:text-white'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}

                  <button
                    onClick={() => setIsMuted(!isMuted)}
                    className="p-1.5 rounded text-neutral-400 hover:text-white"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={toggleFullscreen}
                    className="p-1.5 rounded text-neutral-400 hover:text-white"
                  >
                    <Maximize className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Side: Chapter Details & Note Taking */}
          <div className="p-5 bg-neutral-900 border-l border-neutral-800 flex flex-col justify-between space-y-4">
            <div>
              <h3 className="text-base font-bold text-white mb-1">
                {recordedClass.titleBn || recordedClass.title}
              </h3>
              <p className="text-xs text-neutral-400 leading-relaxed mb-4">
                {recordedClass.summaryBn}
              </p>

              {/* Sub-tabs */}
              <div className="flex border-b border-neutral-800 text-xs mb-3">
                <button
                  onClick={() => setActiveTab('notes')}
                  className={`pb-2 px-3 font-semibold ${
                    activeTab === 'notes' ? 'text-[#FF9933] border-b-2 border-[#FF9933]' : 'text-neutral-500'
                  }`}
                >
                  {t('নোটস ও ফাইল', 'Notes & PDF')}
                </button>
                <button
                  onClick={() => setActiveTab('summary')}
                  className={`pb-2 px-3 font-semibold ${
                    activeTab === 'summary' ? 'text-[#FF9933] border-b-2 border-[#FF9933]' : 'text-neutral-500'
                  }`}
                >
                  {t('ব্যক্তিগত নোট লিখুন', 'My Notes')}
                </button>
              </div>

              {activeTab === 'notes' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-neutral-800/80 border border-neutral-700 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#FF9933]" />
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {t('লেকচার হ্যান্ডআউট ও ফর্মুলা শিট', 'Lecture Handout (Notes)')}
                        </p>
                        <p className="text-[10px] text-neutral-400">Handout • Ready to Save</p>
                      </div>
                    </div>
                    <button
                      onClick={handleDownloadHandout}
                      className="p-1.5 rounded-lg bg-neutral-700 hover:bg-[#FF9933] hover:text-black transition-colors"
                      title={t('ডাউনলোড করুন', 'Download Handout')}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'summary' && (
                <div className="space-y-2">
                  <label className="text-[11px] text-neutral-400">
                    {t('ক্লাস চলাকালীন গুরুত্বপূর্ণ পয়েন্ট লিখে রাখো:', 'Write your notes during lecture:')}
                  </label>
                  <textarea
                    value={notesText}
                    onChange={e => setNotesText(e.target.value)}
                    placeholder={t('এখানে তোমার নোট লেখো...', 'Write notes here...')}
                    rows={5}
                    className="w-full p-2.5 rounded-xl bg-neutral-800 border border-neutral-700 text-xs text-white focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
              )}
            </div>

            {/* Mark as Completed Button */}
            <div className="pt-3 border-t border-neutral-800">
              <button
                onClick={() => {
                  persistCompletion();
                  showToast(t('লেকচার সম্পন্ন হিসেবে সংরক্ষিত হয়েছে!', 'Marked as completed and saved!'));
                }}
                className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                  isCompleted
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#FF9933] text-black hover:bg-[#ffaa55]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isCompleted
                    ? t('সম্পন্ন হিসেবে চিহ্নিত হয়েছে', 'Marked as Completed')
                    : t('লেকচার সম্পূর্ণ করো', 'Mark as Completed')}
                </span>
              </button>
            </div>
          </div>
        </div>

        {toastMsg && (
          <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-neutral-950 text-white text-xs font-bold shadow-xl border border-[#FF9933]/50 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};
