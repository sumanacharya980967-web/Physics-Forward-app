import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { RecordedClass, StudentProgress } from '../../types';
import { safeHttpUrl } from '../../utils/time';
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
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertTriangle,
  Save,
  Captions
} from 'lucide-react';

interface VideoPlayerModalProps {
  recordedClass: RecordedClass;
  onClose: () => void;
  onMarkCompleted?: () => void;
  initialPositionSeconds?: number;
  platform?: 'web' | 'mobile';
  onProgressSaved?: (progress: StudentProgress) => void;
  playlist?: RecordedClass[];
  onSelectRecording?: (rec: RecordedClass) => void;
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
  onProgressSaved,
  playlist,
  onSelectRecording
}) => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const normalizedPlatform: 'web' | 'mobile' = platform === 'mobile' ? 'mobile' : 'web';
  const videoRef = useRef<HTMLVideoElement>(null);
  const completedSyncedRef = useRef(false);
  const lastSavedPosRef = useRef(0);

  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [resolving, setResolving] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [processingState, setProcessingState] = useState<'none' | 'processing' | 'failed'>('none');
  const [resumePos, setResumePos] = useState<number>(initialPositionSeconds || 0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [activeTab, setActiveTab] = useState<'notes' | 'summary' | 'transcript'>('notes');
  const [notesText, setNotesText] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    let cancelled = false;
    completedSyncedRef.current = false;
    lastSavedPosRef.current = 0;
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setIsCompleted(false);
    setResumePos(initialPositionSeconds || 0);
    setResolvedUrl('');
    setAccessError(null);
    setProcessingState('none');
    setNotesText('');

    const init = async () => {
      setResolving(true);
      try {
        const res = await api.getSignedContentUrl({
          type: 'recording',
          id: recordedClass.id,
          courseId: recordedClass.courseId
        });
        if (!cancelled) {
          const nextUrl = res.url || (recordedClass.videoUrl !== '__SIGNED_REQUIRED__' ? recordedClass.videoUrl : '');
          setResolvedUrl(nextUrl);
        }
      } catch (err) {
        if (!cancelled) {
          const apiErr = err as Error & { status?: number; code?: string };
          if (apiErr.status === 409) {
            const isFailed = recordedClass.recordingStatus === 'failed' || apiErr.message.toLowerCase().includes('fail');
            setProcessingState(isFailed ? 'failed' : 'processing');
            setAccessError(
              apiErr.message ||
                (isFailed
                  ? t('রেকর্ডিং প্রক্রিয়াকরণ ব্যর্থ হয়েছে।', 'Recording processing failed.')
                  : t('রেকর্ডিংটি এখনও প্রসেস হচ্ছে, অনুগ্রহ করে পরে আবার দেখুন।', 'Recording is currently processing and will be available shortly.'))
            );
          } else if (apiErr.status === 403) {
            setAccessError(
              apiErr.message ||
                t('এই রেকর্ডিং দেখার জন্য সক্রিয় এনরোলমেন্ট প্রয়োজন।', 'Active enrollment required to watch this recording.')
            );
          } else if (recordedClass.videoUrl && recordedClass.videoUrl !== '__SIGNED_REQUIRED__') {
            setResolvedUrl(recordedClass.videoUrl);
          } else {
            setAccessError(apiErr.message || t('ভিডিও স্ট্রিম লোড করা যায়নি।', 'Could not load video stream.'));
          }
        }
      } finally {
        if (!cancelled) setResolving(false);
      }

      if (user?.id) {
        try {
          const prog = await api.getProgress(user.id);
          if (!cancelled) {
            if (prog.completedRecordingIds?.includes(recordedClass.id)) {
              setIsCompleted(true);
              completedSyncedRef.current = true;
            }
            if (initialPositionSeconds === undefined) {
              const pos = prog.videoPositions?.[recordedClass.id];
              if (typeof pos === 'number' && pos > 0) setResumePos(pos);
            }
            const savedNote = prog.lessonNotes?.[recordedClass.id];
            if (typeof savedNote === 'string') {
              setNotesText(savedNote);
            }
          }
        } catch {
          // ignore silent fetch error
        }
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [recordedClass.id, recordedClass.courseId, retryCounter]);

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
      // silent progress sync failure
    }
  };

  const handleSaveNotes = async () => {
    if (!user?.id) {
      showToast(t('নোট সংরক্ষণ করতে লগইন করুন।', 'Sign in to save lecture notes.'));
      return;
    }
    setSavingNotes(true);
    try {
      const updated = await api.saveProgress({
        studentId: user.id,
        recordingId: recordedClass.id,
        courseId: recordedClass.courseId,
        lessonNote: { lessonId: recordedClass.id, text: notesText },
        platform: normalizedPlatform
      });
      onProgressSaved?.(updated);
      showToast(t('নোটস সংরক্ষিত হয়েছে!', 'Notes saved to your account!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('নোট সংরক্ষণ ব্যর্থ হয়েছে', 'Failed to save notes'));
    } finally {
      setSavingNotes(false);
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
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const changeSpeed = (speed: number) => {
    setPlaybackRate(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = Number(e.target.value);
    setCurrentTime(target);
    if (videoRef.current) {
      videoRef.current.currentTime = target;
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

  const switchToPlaylistItem = (nextRec: RecordedClass) => {
    if (videoRef.current && videoRef.current.currentTime > 1) {
      syncProgress(videoRef.current.currentTime);
    }
    onSelectRecording?.(nextRec);
  };

  const formatTime = (secs: number) => {
    const safe = Math.max(0, Math.floor(secs || 0));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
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
      recordedClass.transcriptText ? `\nTranscript:\n${recordedClass.transcriptText}` : '',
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
  const safeCaptionsSrc = safeHttpUrl(recordedClass.captionsUrl);

  const currentIndex = playlist ? playlist.findIndex(r => r.id === recordedClass.id) : -1;
  const prevRec = playlist && currentIndex > 0 ? playlist[currentIndex - 1] : null;
  const nextRec =
    playlist && currentIndex >= 0 && currentIndex < playlist.length - 1 ? playlist[currentIndex + 1] : null;

  const effectiveDuration = duration || Math.max(1, (recordedClass.durationMinutes || 1) * 60);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={t('ভিডিও প্লেয়ার', 'Recorded Lecture Player')}
    >
      <div className="bg-neutral-900 text-white rounded-2xl w-full max-w-5xl overflow-hidden shadow-2xl border border-neutral-800 flex flex-col max-h-[95vh] relative">
        {/* Top bar */}
        <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-neutral-300 min-w-0">
            <span className="font-bold text-[#FF9933] truncate">{recordedClass.subject}</span>
            <span aria-hidden="true" className="text-neutral-600">·</span>
            <span className="truncate text-neutral-400">{recordedClass.chapterBn || recordedClass.chapter}</span>
            <span aria-hidden="true" className="text-neutral-600 hidden md:inline">·</span>
            <span className="hidden md:inline font-mono text-[11px] text-neutral-400 shrink-0">
              {t('অডিও:', 'Audio:')} {(recordedClass.audioLanguage || recordedClass.videoLanguage || 'bn').toUpperCase()}
              {' · '}
              {recordedClass.subtitleLanguages && recordedClass.subtitleLanguages.length > 0
                ? `${t('সাবটাইটেল:', 'Sub:')} ${recordedClass.subtitleLanguages.join(', ').toUpperCase()}`
                : t('সাবটাইটেল যুক্ত নেই', 'No subtitles')}
            </span>
            {recordedClass.teacherName && (
              <>
                <span aria-hidden="true" className="text-neutral-600 hidden sm:inline">·</span>
                <span className="hidden sm:inline truncate text-neutral-400">{recordedClass.teacherName}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onSelectRecording && playlist && playlist.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!prevRec}
                  onClick={() => prevRec && switchToPlaylistItem(prevRec)}
                  aria-label={t('পূর্ববর্তী লেকচার', 'Previous lecture')}
                  className="min-h-[34px] px-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t('আগেরটি', 'Prev')}</span>
                </button>
                <button
                  type="button"
                  disabled={!nextRec}
                  onClick={() => nextRec && switchToPlaylistItem(nextRec)}
                  aria-label={t('পরবর্তী লেকচার', 'Next lecture')}
                  className="min-h-[34px] px-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span className="hidden sm:inline">{t('পরবর্তী', 'Next')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={handleCloseWithSync}
              aria-label={t('প্লেয়ার বন্ধ করুন', 'Close video player')}
              className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-neutral-400 hover:text-white hover:bg-neutral-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Video Stage + Side Resources */}
        <div className="grid grid-cols-1 lg:grid-cols-3 flex-1 overflow-y-auto">
          {/* Main Video View */}
          <div className="lg:col-span-2 bg-black flex flex-col justify-center relative">
            {resolving ? (
              <div className="aspect-video flex flex-col items-center justify-center gap-2 text-xs text-neutral-400">
                <RefreshCw className="w-6 h-6 animate-spin text-[#FF9933]" />
                <span>{t('ভিডিও স্ট্রিম লোড হচ্ছে...', 'Preparing secure video stream...')}</span>
              </div>
            ) : accessError ? (
              <div className="aspect-video flex flex-col items-center justify-center p-6 text-center space-y-3">
                {processingState === 'processing' ? (
                  <Clock className="w-10 h-10 text-[#FF9933]" />
                ) : processingState === 'failed' ? (
                  <AlertTriangle className="w-10 h-10 text-red-400" />
                ) : (
                  <Lock className="w-10 h-10 text-[#FF9933]" />
                )}
                <p className="text-sm font-bold text-white">
                  {processingState === 'processing'
                    ? t('রেকর্ডিং প্রক্রিয়াধীন', 'Recording Processing')
                    : processingState === 'failed'
                    ? t('প্রক্রিয়াকরণ ব্যর্থ', 'Processing Failed')
                    : t('অ্যাক্সেস সীমাবদ্ধ', 'Access Restricted')}
                </p>
                <p className="text-xs text-neutral-400 max-w-md">{accessError}</p>
                <button
                  type="button"
                  onClick={() => setRetryCounter(c => c + 1)}
                  className="px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('আবার চেষ্টা করুন', 'Retry')}</span>
                </button>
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
                crossOrigin="anonymous"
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
                className="w-full aspect-video object-contain bg-black"
                onClick={togglePlay}
              >
                {safeCaptionsSrc && showCaptions && (
                  <track kind="subtitles" src={safeCaptionsSrc} srcLang={lang} label="Subtitles" default />
                )}
              </video>
            )}

            {/* Seek Bar + Custom Control Overlay */}
            <div className="p-3 bg-neutral-950/95 border-t border-neutral-800 space-y-2.5 text-xs">
              {!ytEmbed && !accessError && !resolving && (
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={effectiveDuration}
                    step={1}
                    value={Math.min(currentTime, effectiveDuration)}
                    onChange={handleSeek}
                    aria-label={t('ভিডিও সিক বার', 'Seek video position')}
                    className="w-full h-1.5 accent-[#FF9933] cursor-pointer"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  {!ytEmbed && !accessError && (
                    <>
                      <button
                        type="button"
                        onClick={togglePlay}
                        aria-label={isPlaying ? t('বিরতি', 'Pause') : t('চালান', 'Play')}
                        className="min-h-[36px] min-w-[36px] p-2 rounded-lg bg-[#FF9933] text-black font-bold hover:bg-[#ffaa55] flex items-center justify-center"
                      >
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>

                      <div className="flex items-center gap-1.5 text-neutral-300 font-mono tabular-nums">
                        <span>{formatTime(currentTime)}</span>
                        <span>/</span>
                        <span>{formatTime(effectiveDuration)}</span>
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={handleBookmarkTimestamp}
                    aria-label={t('সময় বুকমার্ক করুন', 'Bookmark current timestamp')}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t('বুকমার্ক', 'Bookmark')}</span>
                  </button>
                </div>

                {/* Speed & Media controls */}
                {!ytEmbed && !accessError && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-neutral-400 text-[11px]">{t('গতি:', 'Speed:')}</span>
                    {[0.75, 1, 1.25, 1.5, 2].map(rate => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => changeSpeed(rate)}
                        className={`px-2 py-1 rounded text-[11px] font-bold font-mono tabular-nums ${
                          playbackRate === rate
                            ? 'bg-[#FF9933] text-black'
                            : 'bg-neutral-800 text-neutral-400 hover:text-white'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}

                    {safeCaptionsSrc && (
                      <button
                        type="button"
                        onClick={() => setShowCaptions(prev => !prev)}
                        aria-label={t('সাবটাইটেল টগল', 'Toggle subtitles')}
                        className={`p-1.5 rounded ${showCaptions ? 'text-[#FF9933]' : 'text-neutral-400 hover:text-white'}`}
                      >
                        <Captions className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsMuted(!isMuted)}
                      aria-label={isMuted ? t('শব্দ চালু', 'Unmute') : t('নিঃশব্দ', 'Mute')}
                      className="p-1.5 rounded text-neutral-400 hover:text-white"
                    >
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      aria-label={t('পূর্ণ স্ক্রিন', 'Toggle fullscreen')}
                      className="p-1.5 rounded text-neutral-400 hover:text-white"
                    >
                      <Maximize className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Side: Details, Notes & Transcript */}
          <div className="p-5 bg-neutral-900 border-l border-neutral-800 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h3 className="text-base font-bold text-white leading-snug">
                {lang === 'bn' ? recordedClass.titleBn || recordedClass.title : recordedClass.title}
              </h3>
              <p className="text-[11px] font-mono text-neutral-400">
                {t('অডিও:', 'Audio:')} {(recordedClass.audioLanguage || recordedClass.videoLanguage || 'bn').toUpperCase()}
                {' · '}
                {recordedClass.subtitleLanguages && recordedClass.subtitleLanguages.length > 0
                  ? `${t('সাবটাইটেল:', 'Subtitles:')} ${recordedClass.subtitleLanguages.join(', ').toUpperCase()}`
                  : t('সাবটাইটেল এখনও যুক্ত হয়নি', 'Subtitles: Not added yet')}
              </p>
              {recordedClass.summaryBn && (
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {recordedClass.summaryBn}
                </p>
              )}

              {/* Sub-tabs */}
              <div className="flex border-b border-neutral-800 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('notes')}
                  className={`pb-2 px-3 font-semibold whitespace-nowrap ${
                    activeTab === 'notes' ? 'text-[#FF9933] border-b-2 border-[#FF9933]' : 'text-neutral-500'
                  }`}
                >
                  {t('নোটস ও ফাইল', 'Handout')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('summary')}
                  className={`pb-2 px-3 font-semibold whitespace-nowrap ${
                    activeTab === 'summary' ? 'text-[#FF9933] border-b-2 border-[#FF9933]' : 'text-neutral-500'
                  }`}
                >
                  {t('আমার নোটস', 'My Notes')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('transcript')}
                  className={`pb-2 px-3 font-semibold whitespace-nowrap ${
                    activeTab === 'transcript' ? 'text-[#FF9933] border-b-2 border-[#FF9933]' : 'text-neutral-500'
                  }`}
                >
                  {t('ট্রান্সক্রিপ্ট', 'Transcript')}
                </button>
              </div>

              {activeTab === 'notes' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-neutral-800/80 border border-neutral-700 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#FF9933] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {t('লেকচার হ্যান্ডআউট ও নোটস', 'Lecture Handout & Notes')}
                        </p>
                        <p className="text-[11px] text-neutral-400">Text Handout · Ready</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadHandout}
                      aria-label={t('হ্যান্ডআউট ডাউনলোড করুন', 'Download lecture handout')}
                      className="p-2 rounded-lg bg-neutral-700 hover:bg-[#FF9933] hover:text-black transition-colors shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'summary' && (
                <div className="space-y-2.5">
                  <label htmlFor="player-notes-input" className="text-[11px] text-neutral-400 block">
                    {t('ক্লাস চলাকালীন গুরুত্বপূর্ণ পয়েন্ট লিখে রাখো:', 'Write personal notes (synced across Web & Mobile):')}
                  </label>
                  <textarea
                    id="player-notes-input"
                    value={notesText}
                    onChange={e => setNotesText(e.target.value)}
                    placeholder={t('এখানে তোমার নোট লেখো...', 'Write notes here...')}
                    rows={5}
                    className="w-full p-2.5 rounded-xl bg-neutral-800 border border-neutral-700 text-xs text-white focus:outline-none focus:border-[#FF9933]"
                  />
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={handleSaveNotes}
                    className="w-full py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{savingNotes ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('নোট সংরক্ষণ করুন', 'Save Notes')}</span>
                  </button>
                </div>
              )}

              {activeTab === 'transcript' && (
                <div className="p-3 rounded-xl bg-neutral-800/60 border border-neutral-800 max-h-56 overflow-y-auto text-xs text-neutral-300 leading-relaxed whitespace-pre-wrap">
                  {recordedClass.transcriptText
                    ? recordedClass.transcriptText
                    : t('এই রেকর্ডিংয়ের জন্য কোনো লিখিত ট্রান্সক্রিপ্ট যুক্ত করা হয়নি।', 'No transcript provided for this lecture yet.')}
                </div>
              )}
            </div>

            {/* Mark as Completed Button */}
            <div className="pt-3 border-t border-neutral-800">
              <button
                type="button"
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
