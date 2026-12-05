import React, { useEffect, useState } from 'react';
import {
  AdminAnalyticsReport,
  Batch,
  Board,
  ClassLevel,
  Course,
  Exam,
  Program,
  Subject,
  User
} from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getBrowserTimezone } from '../../utils/time';
import {
  Download,
  RefreshCw,
  TrendingUp,
  Users,
  BookOpen,
  Award,
  Calendar,
  CreditCard,
  History,
  Search
} from 'lucide-react';

interface AdminAnalyticsTabProps {
  programs: Program[];
  courses: Course[];
  batches: Batch[];
  exams: Exam[];
  boards?: Board[];
  classes?: ClassLevel[];
}

export const AdminAnalyticsTab: React.FC<AdminAnalyticsTabProps> = ({
  programs = [],
  courses = [],
  batches = [],
  exams = [],
  boards = [],
  classes = []
}) => {
  const { hasPermission } = useAuth();
  const { t } = useLanguage();
  const canSeeFinancial = hasPermission('financial_reports');

  const [report, setReport] = useState<AdminAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);

  const [range, setRange] = useState<
    'today' | 'yesterday' | '7d' | '30d' | 'this_month' | 'prev_month' | 'all' | 'custom'
  >('30d');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [tz, setTz] = useState<string>(getBrowserTimezone() || 'Asia/Kolkata');

  const [programId, setProgramId] = useState<string>('all');
  const [boardId, setBoardId] = useState<string>('all');
  const [classId, setClassId] = useState<string>('all');
  const [subject, setSubject] = useState<string>('all');
  const [courseId, setCourseId] = useState<string>('all');
  const [batchId, setBatchId] = useState<string>('all');
  const [teacherId, setTeacherId] = useState<string>('all');
  const [examId, setExamId] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    api.getSubjects().then(list => setSubjects(Array.isArray(list) ? list : [])).catch(() => {});
    api.getTeachers().then(list => setTeachers(Array.isArray(list) ? list : [])).catch(() => {});
  }, []);

  const currentFilters = {
    programId,
    boardId,
    classId,
    subject,
    courseId,
    batchId,
    teacherId,
    examId,
    search: search.trim() || undefined,
    page,
    limit: 20,
    range,
    from: range === 'custom' && customFrom ? customFrom : undefined,
    to: range === 'custom' && customTo ? customTo : undefined,
    tz
  };

  const fetchAnalytics = async () => {
    if (range === 'custom' && (!customFrom || !customTo)) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAdminAnalytics(currentFilters);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [
    programId,
    boardId,
    classId,
    subject,
    courseId,
    batchId,
    teacherId,
    examId,
    search,
    page,
    range,
    customFrom,
    customTo,
    tz
  ]);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    setError(null);
    try {
      await api.downloadAnalyticsCsv('admin', currentFilters);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed');
    } finally {
      setExportingCsv(false);
    }
  };

  const timezoneOptions = Array.from(
    new Set([getBrowserTimezone() || 'Asia/Kolkata', 'Asia/Kolkata', 'UTC', 'Asia/Dhaka'])
  );

  return (
    <div className="space-y-6">
      {/* Header & Filter Studio */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-neutral-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#FF9933]" />
              <span>{t('প্ল্যাটফর্ম অ্যানালিটিক্স ও ফলাফল কেন্দ্র', 'Platform Analytics & Reporting Center')}</span>
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {t(
                'সকল মেট্রিক রিয়েল সেন্ট্রাল ডাটাবেস থেকে গণনা করা হয়েছে। কোনো ডামি ডেটা নেই।',
                'All KPIs, course completions, assessments, attendance & activity metrics computed from the central database.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchAnalytics}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs font-bold text-neutral-700 dark:text-neutral-200 hover:border-[#FF9933] flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t('রিফ্রেশ', 'Refresh')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exportingCsv}
              className="px-3.5 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black hover:bg-[#ffaa55] flex items-center gap-1.5 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exportingCsv ? t('ডাউনলোড হচ্ছে...', 'Exporting...') : t('CSV ডাউনলোড', 'Export CSV')}</span>
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
          <select
            value={range}
            onChange={e => {
              setPage(1);
              setRange(e.target.value as typeof range);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            <option value="today">{t('আজ', 'Today')}</option>
            <option value="yesterday">{t('গতকাল', 'Yesterday')}</option>
            <option value="7d">{t('গত ৭ দিন', 'Last 7 Days')}</option>
            <option value="30d">{t('গত ৩০ দিন', 'Last 30 Days')}</option>
            <option value="this_month">{t('এই মাস', 'This Month')}</option>
            <option value="prev_month">{t('গত মাস', 'Previous Month')}</option>
            <option value="all">{t('সর্বকাল', 'All Time')}</option>
            <option value="custom">{t('কাস্টম তারিখ', 'Custom Range')}</option>
          </select>

          <select
            value={tz}
            onChange={e => setTz(e.target.value)}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            {timezoneOptions.map(zone => (
              <option key={zone} value={zone}>
                TZ: {zone}
              </option>
            ))}
          </select>

          <select
            value={programId}
            onChange={e => {
              setPage(1);
              setProgramId(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            <option value="all">{t('সকল প্রোগ্রাম', 'All Programs')}</option>
            {programs.map(p => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={boardId}
            onChange={e => {
              setPage(1);
              setBoardId(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            <option value="all">{t('সকল বোর্ড', 'All Boards')}</option>
            {boards.map(b => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={classId}
            onChange={e => {
              setPage(1);
              setClassId(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            <option value="all">{t('সকল শ্রেণি', 'All Classes')}</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={subject}
            onChange={e => {
              setPage(1);
              setSubject(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            <option value="all">{t('সকল বিষয়', 'All Subjects')}</option>
            {subjects.map(s => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={courseId}
            onChange={e => {
              setPage(1);
              setCourseId(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            <option value="all">{t('সকল কোর্স', 'All Courses')}</option>
            {courses.map(c => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={batchId}
            onChange={e => {
              setPage(1);
              setBatchId(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            <option value="all">{t('সকল ব্যাচ', 'All Batches')}</option>
            {batches.map(b => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={teacherId}
            onChange={e => {
              setPage(1);
              setTeacherId(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            <option value="all">{t('সকল শিক্ষক', 'All Teachers')}</option>
            {teachers.map(tc => (
              <option key={tc.id} value={tc.id}>
                {tc.name}
              </option>
            ))}
          </select>

          <select
            value={examId}
            onChange={e => {
              setPage(1);
              setExamId(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
          >
            <option value="all">{t('সকল পরীক্ষা', 'All Exams')}</option>
            {exams.map(ex => (
              <option key={ex.id} value={ex.id}>
                {ex.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {range === 'custom' && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="text-neutral-500 font-bold">From:</span>
                <input
                  type="date"
                  value={customFrom}
                  onChange={e => {
                    setPage(1);
                    setCustomFrom(e.target.value);
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-neutral-500 font-bold">To:</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={e => {
                    setPage(1);
                    setCustomTo(e.target.value);
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
                />
              </div>
            </>
          )}

          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder={t('নাম বা ইমেইল দিয়ে শিক্ষার্থী খুঁজুন...', 'Search students by name or email...')}
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
            />
          </div>

          {report && (
            <span className="text-[11px] text-neutral-500 tabular-nums">
              {report.timezone} · Cache {report.cacheAgeSeconds}s
            </span>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-semibold text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>

      {report && (
        <>
          {/* Platform KPIs Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4">
              <div className="flex items-center justify-between text-neutral-500 text-[11px] font-bold">
                <span>{t('শিক্ষার্থী ও সক্রিয়তা', 'Students & Activity')}</span>
                <Users className="w-4 h-4 text-[#FF9933]" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">
                {report.students.totalStudents}
              </p>
              <p className="text-[11px] text-neutral-500 tabular-nums mt-1">
                {report.students.activeLearnersInRange} active · {report.students.inactiveLearnersInRange} no recent activity
              </p>
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4">
              <div className="flex items-center justify-between text-neutral-500 text-[11px] font-bold">
                <span>{t('কোর্স অগ্রগতি', 'Course Completion')}</span>
                <BookOpen className="w-4 h-4 text-[#FF9933]" />
              </div>
              <p className="text-2xl font-black text-[#FF9933] tabular-nums mt-1">
                {report.courses.avgCourseCompletionPct !== null
                  ? `${report.courses.avgCourseCompletionPct}%`
                  : '—'}
              </p>
              <p className="text-[11px] text-neutral-500 tabular-nums mt-1">
                {report.courses.activeEnrollments} active enrollments · {report.courses.completedEnrollments} completed
              </p>
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4">
              <div className="flex items-center justify-between text-neutral-500 text-[11px] font-bold">
                <span>{t('পরীক্ষা ও অ্যাসাইনমেন্ট', 'Exams & Grading')}</span>
                <Award className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                {report.assessments.avgExamScorePct !== null ? `${report.assessments.avgExamScorePct}%` : '—'}
              </p>
              <p className="text-[11px] text-neutral-500 tabular-nums mt-1">
                {report.assessments.pendingEvaluationCount} exam pending · {report.assessments.assignmentsPendingGrading} asg pending
              </p>
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4">
              <div className="flex items-center justify-between text-neutral-500 text-[11px] font-bold">
                <span>{t('উপস্থিতি ও লাইভ', 'Attendance & Live')}</span>
                <Calendar className="w-4 h-4 text-neutral-500" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">
                {report.attendance.avgAttendanceRatePct !== null
                  ? `${report.attendance.avgAttendanceRatePct}%`
                  : '—'}
              </p>
              <p className="text-[11px] text-neutral-500 tabular-nums mt-1">
                {report.attendance.totalSessionsInRange} sessions · {report.attendance.liveClassesCompleted}/{report.attendance.liveClassesScheduled} live done
              </p>
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4">
              <div className="flex items-center justify-between text-neutral-500 text-[11px] font-bold">
                <span>{t('শেখার কার্যক্রম', 'Learning Events')}</span>
                <TrendingUp className="w-4 h-4 text-[#FF9933]" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">
                {report.learning.totalEventsInRange}
              </p>
              <p className="text-[11px] text-neutral-500 tabular-nums mt-1">
                {report.learning.lessonCompletions} lessons · {report.learning.practiceAttempts} practice · {report.learning.materialDownloads} downloads
              </p>
            </div>
          </div>

          {/* Permission-gated Financial Summary */}
          {canSeeFinancial && report.financial !== null && (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('আর্থিক ও পেমেন্ট বিশ্লেষণ', 'Financial & Order Summary')}</span>
                </h4>
                <span className="text-[11px] text-neutral-500">
                  {t('শুধুমাত্র financial_reports অনুমোদিতদের জন্য', 'Permission-gated: financial_reports')}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700">
                  <p className="text-neutral-500 text-[11px]">{t('সম্পন্ন রাজস্ব', 'Completed Revenue')}</p>
                  <p className="text-lg font-black text-neutral-900 dark:text-white tabular-nums mt-0.5">
                    ₹{(report.financial.completedRevenue ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700">
                  <p className="text-neutral-500 text-[11px]">{t('সম্পন্ন অর্ডার', 'Completed Orders')}</p>
                  <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                    {report.financial.completedOrdersCount ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700">
                  <p className="text-neutral-500 text-[11px]">{t('অপেক্ষমাণ অর্ডার', 'Pending Orders')}</p>
                  <p className="text-lg font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                    {report.financial.pendingOrdersCount ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700">
                  <p className="text-neutral-500 text-[11px]">{t('রিফান্ড অর্ডার', 'Refunded Orders')}</p>
                  <p className="text-lg font-black text-neutral-900 dark:text-white tabular-nums mt-0.5">
                    {report.financial.refundedOrdersCount ?? 0} (₹{(report.financial.refundedAmount ?? 0).toLocaleString()})
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Top Courses & Score Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
              <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 font-black text-sm text-neutral-900 dark:text-white">
                {t('কোর্সভিত্তিক সম্পন্ন হার', 'Top Courses by Enrollment & Completion')}
              </div>
              {report.courses.topCourses.length === 0 ? (
                <div className="p-5 text-xs text-neutral-500">No course enrollment records match these filters.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-50 dark:bg-neutral-800/60 text-neutral-500 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="px-4 py-2.5">Course</th>
                        <th className="px-4 py-2.5">Enrolled</th>
                        <th className="px-4 py-2.5">Completed</th>
                        <th className="px-4 py-2.5">Avg Progress</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {report.courses.topCourses.map(c => (
                        <tr key={c.courseId}>
                          <td className="px-4 py-2.5 font-bold text-neutral-900 dark:text-white">{c.title}</td>
                          <td className="px-4 py-2.5 tabular-nums">{c.enrolledCount}</td>
                          <td className="px-4 py-2.5 tabular-nums">{c.completedCount}</td>
                          <td className="px-4 py-2.5 tabular-nums font-bold text-[#FF9933]">{c.avgCompletionPct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
              <div className="font-black text-sm text-neutral-900 dark:text-white">
                {t('প্রকাশিত পরীক্ষার নম্বর বিন্যাস', 'Published Exam Score Distribution')}
              </div>
              {report.assessments.scoreDistribution.every(d => d.count === 0) ? (
                <p className="text-xs text-neutral-500">No published exam attempts in this date range.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {(() => {
                    const maxCount = Math.max(1, ...report.assessments.scoreDistribution.map(d => d.count));
                    return report.assessments.scoreDistribution.map(bucket => (
                      <div key={bucket.label} className="space-y-1">
                        <div className="flex justify-between font-semibold tabular-nums">
                          <span className="text-neutral-700 dark:text-neutral-300">{bucket.label}</span>
                          <span className="text-neutral-900 dark:text-white">{bucket.count}</span>
                        </div>
                        <div className="h-2 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#FF9933] rounded-full"
                            style={{ width: `${Math.round((bucket.count / maxCount) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              )}

              {report.learning.eventBreakdown.length > 0 && (
                <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800">
                  <p className="text-[11px] font-bold text-neutral-500 uppercase mb-2">
                    {t('ইভেন্ট বিভাজন', 'Activity Event Breakdown')}
                  </p>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    {report.learning.eventBreakdown.map(ev => (
                      <span
                        key={ev.eventType}
                        className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold tabular-nums"
                      >
                        {ev.eventType.replace(/_/g, ' ')}: <strong>{ev.count}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Exam Analytics Table */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
              <span className="font-black text-sm text-neutral-900 dark:text-white">
                {t('পরীক্ষাভিত্তিক ফলাফল পরিসংখ্যান', 'Exam Analytics')}
              </span>
              <span className="text-xs text-neutral-500 tabular-nums">
                Question Bank: {report.assessments.questionBankSize} questions
              </span>
            </div>
            {report.assessments.examStats.length === 0 ? (
              <div className="p-5 text-xs text-neutral-500">No exam analytics match these filters.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-neutral-800/60 text-neutral-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="px-4 py-2.5">Exam</th>
                      <th className="px-4 py-2.5">Attempts</th>
                      <th className="px-4 py-2.5">Published</th>
                      <th className="px-4 py-2.5">Avg Score</th>
                      <th className="px-4 py-2.5">Pass Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {report.assessments.examStats.map(ex => (
                      <tr key={ex.examId}>
                        <td className="px-4 py-2.5 font-bold text-neutral-900 dark:text-white">{ex.title}</td>
                        <td className="px-4 py-2.5 tabular-nums">{ex.attemptsCount}</td>
                        <td className="px-4 py-2.5 tabular-nums">{ex.publishedCount}</td>
                        <td className="px-4 py-2.5 tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {ex.avgScorePct !== null ? `${ex.avgScorePct}%` : '—'}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums">
                          {ex.passRatePct !== null ? `${ex.passRatePct}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Searchable & Paginated Student Progress Table */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
              <span className="font-black text-sm text-neutral-900 dark:text-white">
                {t('শিক্ষার্থী অগ্রগতি ও পারফরম্যান্স', 'Student Progress & Assessment Table')} ({report.studentRows.total})
              </span>
              <span className="text-[11px] text-neutral-500 tabular-nums">
                Page {report.studentRows.page} of {report.studentRows.totalPages}
              </span>
            </div>

            {report.studentRows.items.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                No students match the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-neutral-800/60 text-neutral-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Program / Batch</th>
                      <th className="px-4 py-2.5">Courses</th>
                      <th className="px-4 py-2.5">Course Progress</th>
                      <th className="px-4 py-2.5">Exam Avg</th>
                      <th className="px-4 py-2.5">Assignments</th>
                      <th className="px-4 py-2.5">Attendance</th>
                      <th className="px-4 py-2.5">Activity State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {report.studentRows.items.map(row => (
                      <tr key={row.studentId}>
                        <td className="px-4 py-2.5">
                          <p className="font-bold text-neutral-900 dark:text-white">{row.studentName}</p>
                          <p className="text-[11px] text-neutral-500">{row.email}</p>
                        </td>
                        <td className="px-4 py-2.5 text-neutral-600 dark:text-neutral-300">
                          {[row.programName, row.batchName].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums">{row.enrolledCoursesCount}</td>
                        <td className="px-4 py-2.5 tabular-nums font-bold text-[#FF9933]">
                          {row.avgCourseProgressPct}%
                        </td>
                        <td className="px-4 py-2.5 tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {row.avgExamScorePct !== null ? `${row.avgExamScorePct}% (${row.examsTakenCount})` : '—'}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums">{row.assignmentsSubmittedCount}</td>
                        <td className="px-4 py-2.5 tabular-nums">
                          {row.attendanceRatePct !== null ? `${row.attendanceRatePct}%` : '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-block px-2 py-0.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-[10px] font-bold text-neutral-700 dark:text-neutral-300">
                            {row.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {report.studentRows.totalPages > 1 && (
              <div className="p-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-2 text-xs">
                <button
                  type="button"
                  disabled={report.studentRows.page <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 font-bold disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={report.studentRows.page >= report.studentRows.totalPages}
                  onClick={() => setPage(p => p + 1)}
                  className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 font-bold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          {/* Recent Published Result Revisions Audit */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-2 font-black text-sm text-neutral-900 dark:text-white">
              <History className="w-4 h-4 text-[#FF9933]" />
              <span>{t('সাম্প্রতিক প্রকাশিত ফলাফল সংশোধন ইতিহাস', 'Recent Published Result Revisions')}</span>
            </div>
            {report.recentResultRevisions.length === 0 ? (
              <div className="p-5 text-xs text-neutral-500">No published result overrides recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-neutral-800/60 text-neutral-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="px-4 py-2.5">Version</th>
                      <th className="px-4 py-2.5">Actor</th>
                      <th className="px-4 py-2.5">Change Summary</th>
                      <th className="px-4 py-2.5">Override Reason</th>
                      <th className="px-4 py-2.5">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {report.recentResultRevisions.map((rev, idx) => (
                      <tr key={`${rev.entityId || rev.targetName || 'rev'}-${rev.version}-${idx}`}>
                        <td className="px-4 py-2.5 font-bold tabular-nums">
                          v{rev.version} · {rev.entityType === 'exam_attempt' ? 'Exam' : 'Assignment'}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-neutral-900 dark:text-white">
                          {rev.changedByName}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-neutral-600 dark:text-neutral-300">
                          {rev.targetName ? <span className="font-semibold text-neutral-800 dark:text-neutral-200 mr-1.5">{rev.targetName}:</span> : null}
                          {rev.previousScore} → <strong className="text-neutral-900 dark:text-white">{rev.newScore}</strong>
                          {rev.previousPercentage !== undefined && rev.newPercentage !== undefined
                            ? ` (${rev.previousPercentage}% → ${rev.newPercentage}%)`
                            : ''}
                        </td>
                        <td className="px-4 py-2.5 text-neutral-700 dark:text-neutral-300">{rev.reason}</td>
                        <td className="px-4 py-2.5 text-neutral-500 tabular-nums">
                          {new Date(rev.changedAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
