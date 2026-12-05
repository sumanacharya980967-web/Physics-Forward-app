import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Batch, Course, LiveClass, Program, PublicFacultyCard, StudyMaterial } from '../../types';
import { api } from '../../services/api';
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  GraduationCap,
  Layers,
  Users,
  Video
} from 'lucide-react';

interface ProgramDetailViewProps {
  program: Program;
  allPrograms: Program[];
  courses: Course[];
  batches: Batch[];
  liveClasses: LiveClass[];
  faculty: PublicFacultyCard[];
  publicMaterials: StudyMaterial[];
  faqs: { qBn: string; qEn: string; aBn: string; aEn: string }[];
  onBack: () => void;
  onSelectProgram: (program: Program) => void;
  onSelectCourse: (course: Course) => void;
  onExploreCourse: (course: Course) => void;
  onNavigatePrograms?: () => void;
}

export const ProgramDetailView: React.FC<ProgramDetailViewProps> = ({
  program,
  allPrograms,
  courses,
  batches,
  liveClasses,
  faculty,
  publicMaterials,
  faqs,
  onBack,
  onSelectProgram,
  onSelectCourse,
  onExploreCourse,
  onNavigatePrograms
}) => {
  const { t } = useLanguage();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  const programCourses = courses
    .filter(c => c.programId === program.id && !c.archived && c.published !== false && c.displayOnWebsite !== false)
    .sort((a, b) => (a.order || 999) - (b.order || 999));

  const programBatches = batches
    .filter(b => b.programId === program.id && !b.archived && b.workflowStatus !== 'draft')
    .sort((a, b) => (a.order || 999) - (b.order || 999));

  const programLive = liveClasses.filter(
    l => l.programId === program.id && (l.status === 'live' || l.status === 'upcoming')
  );

  const programMaterials = publicMaterials.filter(
    m =>
      !m.archived &&
      m.published !== false &&
      (m.accessRule === 'public' || m.accessRule === 'preview') &&
      (!m.programId || m.programId === program.id)
  );

  const relatedPrograms = allPrograms
    .filter(p => p.id !== program.id && p.active && !p.archived && p.displayOnWebsite !== false)
    .slice(0, 3);

  const programFaculty = faculty.filter(f => {
    const namesInCourses = new Set(programCourses.map(c => (c.facultyName || '').toLowerCase()));
    const namesInBatches = new Set(programBatches.map(b => (b.teacherName || '').toLowerCase()));
    return (
      namesInCourses.has(f.name.toLowerCase()) ||
      namesInBatches.has(f.name.toLowerCase()) ||
      programCourses.some(c => c.assignedTeacherId === f.id)
    );
  });

  const displayFaculty = programFaculty.length > 0 ? programFaculty : faculty;
  const openEnrollCourse = programCourses.find(c => c.enrollmentOpen !== false) || programCourses[0];

  return (
    <div className="space-y-10 pb-12">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:border-[#FF9933] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#FF9933]" />
            <span>{t('হোম', 'Home')}</span>
          </button>
          <span className="text-neutral-400">/</span>
          <button
            type="button"
            onClick={() => (onNavigatePrograms ? onNavigatePrograms() : onBack())}
            className="font-bold text-neutral-600 dark:text-neutral-300 hover:text-[#FF9933]"
          >
            {t('প্রোগ্রামসমূহ', 'Programs')}
          </button>
          <span className="text-neutral-400">/</span>
          <span className="font-bold text-neutral-900 dark:text-white">{program.name}</span>
        </div>

        <span className="text-xs font-mono font-bold text-neutral-500 dark:text-neutral-400">
          /programs/{program.slug || program.code.toLowerCase()} · {program.code} · {program.duration || '12 Months'}
        </span>
      </div>

      {/* Program Hero Banner */}
      <section className="rounded-3xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-lg">
        <div className="relative bg-neutral-950 text-white p-6 sm:p-10">
          {(program.bannerUrl || program.imageUrl) && (
            <img
              src={program.bannerUrl || program.imageUrl}
              alt={program.name}
              className="absolute inset-0 w-full h-full object-cover opacity-25"
            />
          )}
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#FF9933]">
                <GraduationCap className="w-4 h-4" />
                <span className="uppercase tracking-wider">{program.badge || program.category}</span>
                <span>·</span>
                <span>{program.subject || 'Physics'}</span>
                {program.eligibility && (
                  <>
                    <span>·</span>
                    <span className="text-neutral-300">{t(program.eligibilityBn || program.eligibility, program.eligibility)}</span>
                  </>
                )}
              </div>

              <div>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                  {program.name}
                </h1>
                <p className="text-lg font-bold text-[#FF9933] mt-1">{program.nameBn}</p>
              </div>

              <p className="text-sm text-neutral-300 leading-relaxed max-w-2xl">
                {t(program.descriptionBn || program.description, program.description)}
              </p>

              <div className="p-3.5 rounded-2xl bg-black/55 border border-neutral-800 text-xs font-mono text-neutral-200">
                <span className="block text-[10px] font-sans font-bold uppercase tracking-wider text-[#FF9933] mb-1">
                  {t('একাডেমিক পথচলা (Academic Hierarchy)', 'Academic Curriculum Flow')}
                </span>
                {program.flowPath || `${program.name} → ${program.subject || 'Physics'} → Courses → Chapters → Lessons → Assessments`}
              </div>
            </div>

            <div className="lg:col-span-4 bg-white/5 backdrop-blur-sm border border-neutral-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-neutral-400">{t('প্রোগ্রাম ফি', 'Program Fee')}</span>
                <span className="text-2xl font-black text-white font-mono tabular-nums">
                  {program.basePrice ? `₹${program.basePrice}` : openEnrollCourse ? `₹${openEnrollCourse.price}` : t('বিনামূল্যে', 'FREE')}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-neutral-300 border-t border-neutral-800 pt-3">
                <p>{programCourses.length} {t('সক্রিয় কোর্স', 'Published Courses')}</p>
                <p>{programBatches.length} {t('চলমান ও আসন্ন ব্যাচ', 'Active / Scheduled Batches')}</p>
                <p>{programLive.length} {t('আসন্ন লাইভ সেশন', 'Upcoming Live Sessions')}</p>
              </div>

              {openEnrollCourse ? (
                <button
                  type="button"
                  onClick={() => onSelectCourse(openEnrollCourse)}
                  className="w-full py-3 px-4 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-black text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <span>{t('এখনই এনরোল করুন', 'Enroll in Program')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <div className="text-xs font-semibold text-neutral-400 text-center py-2">
                  {t('কোর্স শীঘ্রই যুক্ত হচ্ছে', 'Admissions opening soon')}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Courses in Program */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black text-neutral-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#FF9933]" />
              <span>{t('এই প্রোগ্রামের কোর্সসমূহ', 'Courses in This Program')}</span>
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {t('অধ্যায়, ফ্রি প্রিভিউ এবং সম্পূর্ণ সিলেবাস দেখুন', 'Inspect syllabus chapters, preview lessons, or enroll directly')}
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[#FF9933] tabular-nums">
            {programCourses.length} {t('টি কোর্স', 'Courses')}
          </span>
        </div>

        {programCourses.length === 0 ? (
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
            {t('এই প্রোগ্রামের কোর্সসমূহ শীঘ্রই প্রকাশিত হবে।', 'No published courses under this program yet.')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {programCourses.map(course => {
              const lessonCount =
                course.totalLessons ||
                (course.syllabus || []).reduce((acc, ch) => acc + (ch.lessons?.length || 0), 0);
              const isClosed = course.enrollmentOpen === false;
              return (
                <div
                  key={course.id}
                  className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 flex flex-col justify-between gap-4 hover:border-[#FF9933] transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                      <span className="text-[#FF9933] uppercase">{course.subject || 'Physics'}</span>
                      <span className="font-mono tabular-nums">
                        {(course.syllabus || []).length} {t('অধ্যায়', 'Ch')} · {lessonCount} {t('পাঠ', 'Lessons')}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-neutral-900 dark:text-white">
                      {t(course.titleBn || course.title, course.title)}
                    </h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2">
                      {t(course.shortDescriptionBn || course.descriptionBn || course.description, course.shortDescription || course.description)}
                    </p>
                    {course.facultyName && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {t('শিক্ষক:', 'Faculty:')} <span className="font-semibold text-neutral-800 dark:text-neutral-200">{course.facultyName}</span>
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                    <span className="text-lg font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                      {course.isFree || course.price === 0 ? t('বিনামূল্যে', 'FREE') : `₹${course.price}`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onExploreCourse(course)}
                        className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:border-[#FF9933]"
                      >
                        {t('সিলেবাস ও প্রিভিউ', 'Syllabus')}
                      </button>
                      <button
                        type="button"
                        disabled={isClosed}
                        onClick={() => onSelectCourse(course)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold ${
                          isClosed
                            ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed'
                            : 'bg-[#FF9933] hover:bg-[#ffaa55] text-black'
                        }`}
                      >
                        {isClosed ? t('ভর্তি বন্ধ', 'Closed') : t('এনরোল', 'Enroll')}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Batches & Upcoming Live Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
          <h3 className="text-base font-black text-neutral-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#FF9933]" />
            <span>{t('ব্যাচ ও রুটিন', 'Batches & Schedule')}</span>
          </h3>
          {programBatches.length === 0 ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {t('এই প্রোগ্রামের ব্যাচের সময়সূচী শীঘ্রই ঘোষণা করা হবে।', 'Batch schedules for this program will be posted shortly.')}
            </p>
          ) : (
            <div className="space-y-3">
              {programBatches.map(b => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-neutral-900 dark:text-white">{t(b.nameBn || b.name, b.name)}</span>
                    <span className="font-mono text-[11px] font-bold text-[#FF9933] uppercase">{b.status}</span>
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-300">
                    {t(b.scheduleBn || b.schedule, b.schedule)} {b.classTiming ? `· ${b.classTiming}` : ''}
                  </p>
                  <p className="text-neutral-500 dark:text-neutral-400">
                    {t('শিক্ষক:', 'Teacher:')} {b.teacherName} · {b.enrolledCount}/{b.capacity} {t('শিক্ষার্থী', 'students')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
          <h3 className="text-base font-black text-neutral-900 dark:text-white flex items-center gap-2">
            <Video className="w-4 h-4 text-[#FF9933]" />
            <span>{t('আসন্ন লাইভ ক্লাস', 'Upcoming Live Classes')}</span>
          </h3>
          {programLive.length === 0 ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {t('বর্তমানে নির্ধারিত কোনো পাবলিক লাইভ ক্লাস নেই।', 'No upcoming public live sessions listed right now.')}
            </p>
          ) : (
            <div className="space-y-3">
              {programLive.slice(0, 4).map(lc => (
                <div
                  key={lc.id}
                  className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-neutral-900 dark:text-white">{t(lc.titleBn || lc.title, lc.title)}</span>
                    <span className="text-[11px] font-mono text-[#FF9933] uppercase shrink-0">{lc.status}</span>
                  </div>
                  <div className="flex items-center gap-3 text-neutral-500 dark:text-neutral-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#FF9933]" />
                      {new Date(lc.scheduledAt).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#FF9933]" />
                      {lc.durationMinutes}m
                    </span>
                    <span>{lc.teacherName}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Program Faculty & Features */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
          <h3 className="text-base font-black text-neutral-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#FF9933]" />
            <span>{t('অভিজ্ঞ শিক্ষকমণ্ডলী', 'Program Faculty')}</span>
          </h3>
          {displayFaculty.length === 0 ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {t('শিক্ষকদের তথ্য শীঘ্রই যুক্ত করা হবে।', 'Faculty profiles are managed from the central portal.')}
            </p>
          ) : (
            <div className="space-y-3">
              {displayFaculty.map(f => (
                <div
                  key={f.id}
                  className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-start gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FF9933] text-black font-black flex items-center justify-center shrink-0 text-sm overflow-hidden">
                    {f.avatar ? <img src={f.avatar} alt={f.name} className="w-full h-full object-cover" /> : f.name.charAt(0)}
                  </div>
                  <div className="min-w-0 text-xs space-y-0.5">
                    <p className="font-bold text-neutral-900 dark:text-white">{f.name}</p>
                    <p className="text-[#FF9933] font-semibold">
                      {f.qualification || 'M.Sc. Physics'} {f.experience ? `· ${f.experience}` : ''}
                    </p>
                    {f.bio && (
                      <p className="text-neutral-600 dark:text-neutral-400 line-clamp-2">
                        {t(f.bioBn || f.bio, f.bio)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
          <h3 className="text-base font-black text-neutral-900 dark:text-white flex items-center gap-2">
            <Atom className="w-4 h-4 text-[#FF9933]" />
            <span>{t('প্রোগ্রামের মূল বৈশিষ্ট্য', 'What Is Included')}</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(program.includedItemsBn && program.includedItemsBn.length > 0
              ? program.includedItemsBn
              : program.features || program.includedItems || []
            ).map((feat, i) => (
              <div
                key={i}
                className="flex items-start gap-2 p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-800 dark:text-neutral-200"
              >
                <CheckCircle2 className="w-4 h-4 text-[#FF9933] shrink-0 mt-0.5" />
                <span>{feat}</span>
              </div>
            ))}
          </div>

          {programMaterials.length > 0 && (
            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
              <p className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                {t('বিনামূল্যে নমুনা নোটস ও মেটেরিয়াল', 'Free Sample Study Resources')}
              </p>
              {downloadMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{downloadMsg}</p>}
              {programMaterials.slice(0, 3).map(m => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs"
                >
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">
                    {t(m.titleBn || m.title, m.title)}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.downloadMaterial(m.id, `${m.title || m.id}.pdf`);
                        setDownloadMsg(t(`ডাউনলোড সম্পন্ন: ${m.title}`, `Downloaded: ${m.title}`));
                      } catch {
                        setDownloadMsg(t('ডাউনলোড করা যায়নি।', 'Could not download sample resource.'));
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FF9933] text-black font-bold shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{m.fileSize}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Program FAQs */}
      {faqs.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-black text-neutral-900 dark:text-white">
            {t('প্রোগ্রাম সম্পর্কিত প্রশ্নোত্তর', 'Program Frequently Asked Questions')}
          </h3>
          <div className="space-y-2">
            {faqs.slice(0, 4).map((item, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={openFaq === idx}
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full p-4 text-left flex items-center justify-between gap-4 font-bold text-xs sm:text-sm text-neutral-900 dark:text-white"
                >
                  <span>{t(item.qBn, item.qEn)}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${openFaq === idx ? 'rotate-180 text-[#FF9933]' : ''}`} />
                </button>
                {openFaq === idx && (
                  <div className="px-4 pb-4 text-xs text-neutral-600 dark:text-neutral-300 border-t border-neutral-100 dark:border-neutral-800 pt-3">
                    {t(item.aBn, item.aEn)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Related Programs */}
      {relatedPrograms.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-black text-neutral-900 dark:text-white">
            {t('অন্যান্য একাডেমিক প্রোগ্রাম', 'Related Programs')}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {relatedPrograms.map(rp => (
              <button
                key={rp.id}
                type="button"
                onClick={() => onSelectProgram(rp)}
                className="text-left p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] transition-colors space-y-1.5"
              >
                <span className="text-[11px] font-bold text-[#FF9933] uppercase">{rp.code}</span>
                <p className="text-sm font-extrabold text-neutral-900 dark:text-white">{rp.name}</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1">{rp.nameBn}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
