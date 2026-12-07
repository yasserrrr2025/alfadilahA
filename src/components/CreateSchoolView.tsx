import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Hash,
  KeyRound,
  Link2,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { PortalRoute } from '../types/portal';
import { buildSchoolUrl, sanitizeSchoolId } from '../services/schoolCloudSync';
import { cleanCivilId } from '../services/smartExcel';

interface CreateSchoolViewProps {
  onNavigate: (route: PortalRoute) => void;
}

const STAGE_OPTIONS = [
  'المرحلة الثانوية — بنين (نظام المسارات)',
  'المرحلة الثانوية — بنات (نظام المسارات)',
  'المرحلة المتوسطة — بنين',
  'المرحلة المتوسطة — بنات',
  'المرحلة الابتدائية — بنين',
  'المرحلة الابتدائية — بنات',
  'مجمع تعليمي متكامل',
];

export const CreateSchoolView: React.FC<CreateSchoolViewProps> = ({ onNavigate }) => {
  const { createNewSchool, exitToPlatformHome } = usePortal();

  const [schoolName, setSchoolName] = useState('');
  const [ministryCode, setMinistryCode] = useState('');
  const [stageLabel, setStageLabel] = useState(STAGE_OPTIONS[0]);
  const [educationDepartment, setEducationDepartment] = useState('الإدارة العامة للتعليم');
  const [principalName, setPrincipalName] = useState('');
  const [adminPin, setAdminPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdSchoolId, setCreatedSchoolId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'teacher' | 'home' | null>(null);

  const normalizedCode = cleanCivilId(ministryCode);
  const previewSlug = normalizedCode ? sanitizeSchoolId(normalizedCode) : 'XXXXX';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (normalizedCode.length < 3) {
      setError('يرجى إدخال الرقم الوزاري الصحيح للمدرسة (3 أرقام على الأقل) — يُستخدم لعزل بوابة مدرستك ومنع تعارض كلمات المرور.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await createNewSchool({
        schoolName,
        ministryCode: normalizedCode,
        schoolSlug: normalizedCode,
        stageLabel,
        educationDepartment,
        principalName,
        adminPin,
      });
      if (!res.ok || !res.schoolId) {
        setError(res.error || 'تعذر إنشاء بوابة المدرسة.');
        return;
      }
      setCreatedSchoolId(res.schoolId);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (text: string, key: 'teacher' | 'home') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2400);
    } catch {
      // ignore
    }
  };

  if (createdSchoolId) {
    const teacherUrl = buildSchoolUrl(createdSchoolId, '#/teacher');
    const homeUrl = buildSchoolUrl(createdSchoolId, '#/home');

    return (
      <div className="min-h-[75vh] py-12 px-4 sm:px-8">
        <div className="max-w-2xl mx-auto glass-panel rounded-3xl overflow-hidden">
          <div className="px-7 py-8 bg-gradient-to-br from-[#1D4ED8] to-[#0F2A6B] text-white space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold text-[#2DD4BF]">
              <CheckCircle2 className="w-4 h-4" />
              تم إنشاء بوابة المدرسة بنجاح وعزلها بالكامل
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold">{schoolName}</h1>
            <p className="text-xs text-white/85">
              الرقم الوزاري المعتمد: <span className="font-mono font-bold text-[#2DD4BF]">{createdSchoolId}</span>
            </p>
          </div>

          <div className="p-7 space-y-5">
            {/* Important Save Warning */}
            <div className="p-4 rounded-2xl bg-amber-500/12 border border-amber-500/35 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  تنبيه مهم جداً: احفظ الروابط الخاصة بمدرستك والرقم الوزاري والرمز السري الآن!
                </p>
                <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                  كل مدرسة معزولة تماماً عن الأخرى. لدخول لوحة المدير مستقبلاً ستستخدم{' '}
                  <strong className="font-mono">الرقم الوزاري ({createdSchoolId})</strong> مع{' '}
                  <strong>الرمز السري</strong> الذي اخترته، وشارك رابط المعلمين أدناه مع معلمي مدرستك.
                </p>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="p-4 glass-subtle rounded-2xl space-y-2">
                <p className="text-xs font-bold text-[#1D4ED8] dark:text-[#38BDF8] flex items-center gap-1.5">
                  <Link2 className="w-4 h-4" />
                  الرابط المخصص لدخول معلمي المدرسة (أرسله للمعلمين)
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={teacherUrl}
                    className="flex-1 px-3 py-2.5 text-xs font-mono glass-input rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(teacherUrl, 'teacher')}
                    className="btn-glass-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    {copiedKey === 'teacher' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'teacher' ? 'تم النسخ' : 'نسخ رابط المعلمين'}
                  </button>
                </div>
              </div>

              <div className="p-4 glass-subtle rounded-2xl space-y-2">
                <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#0D9488]" />
                  رابط البوابة الرئيسية العامة للمدرسة (احفظه في المفضلة)
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={homeUrl}
                    className="flex-1 px-3 py-2.5 text-xs font-mono glass-input rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(homeUrl, 'home')}
                    className="btn-glass-secondary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    {copiedKey === 'home' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'home' ? 'تم النسخ' : 'نسخ رابط البوابة'}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ view: 'admin' })}
                className="btn-glass-primary flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 text-sm font-semibold rounded-xl cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                الدخول إلى لوحة المدير الآن (لربط Drive واستيراد المعلمين)
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[75vh] py-10 md:py-16 px-4 sm:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full glass-subtle text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
            <Sparkles className="w-3.5 h-3.5" />
            بوابة مستقلة ومعزولة 100% بالرقم الوزاري
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            إنشاء بوابة مدرستك الخاصة
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] max-w-xl mx-auto leading-relaxed">
            أدخل الرقم الوزاري واسم المدرسة لإنشاء بوابة معزولة تماماً، مع رابط مخصص للمعلمين ورمز
            سري مستقل لمدير المدرسة لا يتعارض مع أي مدرسة أخرى.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                اسم المدرسة *
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  required
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="مثال: ثانوية الفضيلة الأولى"
                  className="glass-input w-full pr-10 pl-4 py-3 text-sm rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                الرقم الوزاري للمدرسة *
              </label>
              <div className="relative">
                <Hash className="w-4 h-4 text-[#1D4ED8] dark:text-[#38BDF8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  value={ministryCode}
                  onChange={(e) => setMinistryCode(e.target.value)}
                  placeholder="مثال: 44102"
                  className="glass-input w-full pr-10 pl-4 py-2.5 text-sm font-mono rounded-xl"
                />
              </div>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                يُستخدم كمعرّف فريد للرابط ولدخول مدير المدرسة دون أي تعارض.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                الرمز السري لمدير المدرسة (PIN) *
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#0D9488] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  required
                  minLength={4}
                  maxLength={16}
                  type="password"
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value)}
                  placeholder="4 أرقام أو أكثر"
                  className="glass-input w-full pr-10 pl-4 py-2.5 text-sm font-mono rounded-xl"
                />
              </div>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                مرتبط بالرقم الوزاري لمدرستك فقط.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                المرحلة الدراسية
              </label>
              <select
                value={stageLabel}
                onChange={(e) => setStageLabel(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl"
              >
                {STAGE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                اسم مدير المدرسة *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#475569] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  required
                  type="text"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  placeholder="مثال: أ. ياسر الحميدي"
                  className="glass-input w-full pr-10 pl-4 py-2.5 text-sm rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                إدارة التعليم <span className="text-[#475569] font-normal">(اختياري)</span>
              </label>
              <input
                type="text"
                value={educationDepartment}
                onChange={(e) => setEducationDepartment(e.target.value)}
                placeholder="مثال: الإدارة العامة للتعليم بمنطقة ..."
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl glass-subtle text-xs text-[#475569] dark:text-[#94A3B8] space-y-1">
            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              معاينة الرابط المخصص لمدرستك:
            </p>
            <p dir="ltr" className="font-mono text-[11px] text-[#1D4ED8] dark:text-[#38BDF8] break-all">
              {buildSchoolUrl(previewSlug, '#/teacher')}
            </p>
          </div>

          {error && (
            <p className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                exitToPlatformHome();
                onNavigate({ view: 'home' });
              }}
              className="btn-glass-secondary px-5 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
            >
              العودة للرئيسية
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-glass-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'جاري إنشاء بوابة المدرسة...' : 'إنشاء بوابة المدرسة وتوليد الروابط'}
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
