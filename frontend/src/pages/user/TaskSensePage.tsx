import React, { useState } from 'react';
import {
  Sparkles,
  Zap,
  Clock,
  Gauge,
  Layers,
  Wrench,
  BookOpen,
  Lightbulb,
  FileText,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Cpu,
  Scale,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  TaskPrefillData,
  TaskSenseCompareResponse,
  TaskSenseExperienceLevel,
  TaskSenseProviderResult,
} from '../../types';

interface TaskSensePageProps {
  onApplyEstimate: (prefill: TaskPrefillData) => void;
}

const EXPERIENCE_LEVELS: TaskSenseExperienceLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

const MAX_DESCRIPTION_CHARS = 2000;
const MAX_ADDITIONAL_CHARS = 2000;

function deriveTaskTitle(description: string): string {
  const firstLine = description.trim().split(/\r?\n/)[0] || '';
  const firstSentence = firstLine.split(/[.!?]/)[0]?.trim() || firstLine;
  if (firstSentence.length <= 80) return firstSentence;
  return `${firstSentence.slice(0, 77).trim()}...`;
}

function formatHoursRange(min?: number, max?: number): string {
  if (min === undefined || max === undefined) return '—';
  return min === max ? `${min} hrs` : `${min} – ${max} hrs`;
}

interface ProviderTheme {
  name: string;
  subtitle: string;
  buttonLabel: string;
  borderAccent: string;
  headerBg: string;
  iconBg: string;
  iconText: string;
  badgeBg: string;
  badgeText: string;
  skillBg: string;
  skillText: string;
  buttonClasses: string;
  spinnerColor: string;
}

const PROVIDER_THEMES: Record<'gemini' | 'groq', ProviderTheme> = {
  gemini: {
    name: 'Google Gemini',
    subtitle: 'Gemini Structured Analysis',
    buttonLabel: 'Apply Gemini Estimate',
    borderAccent: 'border-indigo-200 dark:border-indigo-900/70',
    headerBg: 'bg-gradient-to-r from-indigo-50/90 to-blue-50/80 dark:from-indigo-950/50 dark:to-blue-950/40',
    iconBg: 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30',
    iconText: 'text-indigo-600 dark:text-indigo-400',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-950/80',
    badgeText: 'text-indigo-700 dark:text-indigo-300',
    skillBg: 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/70 dark:border-indigo-800/60',
    skillText: 'text-indigo-700 dark:text-indigo-300',
    buttonClasses:
      'bg-[#5D87FF] hover:bg-[#4570EA] text-white shadow-md shadow-[#5D87FF]/25',
    spinnerColor: 'text-indigo-600 dark:text-indigo-400',
  },
  groq: {
    name: 'Groq',
    subtitle: 'Groq High-Speed Inference',
    buttonLabel: 'Apply Groq Estimate',
    borderAccent: 'border-emerald-200 dark:border-emerald-900/70',
    headerBg: 'bg-gradient-to-r from-emerald-50/90 to-green-50/80 dark:from-emerald-950/50 dark:to-green-950/40',
    iconBg: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30',
    iconText: 'text-emerald-600 dark:text-emerald-400',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/80',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    skillBg: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/70 dark:border-emerald-800/60',
    skillText: 'text-emerald-700 dark:text-emerald-300',
    buttonClasses:
      'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/25',
    spinnerColor: 'text-emerald-600 dark:text-emerald-400',
  },
};

interface ProviderResultCardProps {
  provider: 'gemini' | 'groq';
  isLoading: boolean;
  result: TaskSenseProviderResult | null;
  onApply: (result: TaskSenseProviderResult) => void;
}

const ProviderResultCard: React.FC<ProviderResultCardProps> = ({
  provider,
  isLoading,
  result,
  onApply,
}) => {
  const theme = PROVIDER_THEMES[provider];
  const ProviderIcon = provider === 'gemini' ? Sparkles : Zap;

  return (
    <div
      className={`spike-card overflow-hidden flex flex-col border ${theme.borderAccent} transition-all`}
    >
      {/* Card Header */}
      <div className={`px-5 py-4 border-b border-slate-100 dark:border-slate-800 ${theme.headerBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBg}`}>
              <ProviderIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {theme.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {result?.model ? `Model: ${result.model}` : theme.subtitle}
              </p>
            </div>
          </div>

          {!isLoading && result && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${theme.badgeBg} ${theme.badgeText}`}
            >
              <Clock className="w-3.5 h-3.5" />
              {result.responseTimeMs > 0 ? `${result.responseTimeMs} ms` : '—'}
            </span>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col gap-5">
        {isLoading ? (
          <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
            <Loader2 className={`w-8 h-8 animate-spin ${theme.spinnerColor}`} />
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Analysing with {theme.name}...
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Measuring response time and generating structured estimate
              </p>
            </div>
          </div>
        ) : !result ? null : !result.success || !result.data ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/70 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-rose-800 dark:text-rose-300">
                {theme.name} Request Failed
              </h4>
              <p className="text-xs text-rose-700 dark:text-rose-300/90 mt-1 leading-relaxed break-words">
                {result.error || 'Unable to generate an estimate from this provider.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Key Metrics Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Clock className="w-3.5 h-3.5" />
                  Estimated Time
                </div>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {formatHoursRange(
                    result.data.estimated_hours.minimum,
                    result.data.estimated_hours.maximum
                  )}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Gauge className="w-3.5 h-3.5" />
                  Difficulty
                </div>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {result.data.difficulty}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Zap className="w-3.5 h-3.5" />
                  Effort Level
                </div>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {result.data.effort}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Layers className="w-3.5 h-3.5" />
                  Complexity
                </div>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {result.data.complexity}
                </p>
              </div>
            </div>

            {/* Required Skills */}
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                <BookOpen className="w-3.5 h-3.5" />
                Required Skills
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {result.data.required_skills.length > 0 ? (
                  result.data.required_skills.map((skill, idx) => (
                    <span
                      key={idx}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${theme.skillBg} ${theme.skillText}`}
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">None specified</span>
                )}
              </div>
            </div>

            {/* Required Resources */}
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                <Wrench className="w-3.5 h-3.5" />
                Required Tools & Resources
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {result.data.required_resources.length > 0 ? (
                  result.data.required_resources.map((resItem, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700"
                    >
                      {resItem}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">None specified</span>
                )}
              </div>
            </div>

            {/* Three Recommendations */}
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                <Lightbulb className="w-3.5 h-3.5" />
                Practical Recommendations
              </h4>
              <ol className="space-y-2">
                {result.data.recommendations.map((rec, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5 ${theme.badgeBg} ${theme.badgeText}`}
                    >
                      {idx + 1}
                    </span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Explanation */}
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                <FileText className="w-3.5 h-3.5" />
                Estimation Explanation
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                {result.data.explanation}
              </p>
            </div>

            {/* Assumptions */}
            {result.data.assumptions.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Assumptions
                </h4>
                <ul className="space-y-1 list-disc list-inside text-xs text-slate-600 dark:text-slate-400">
                  {result.data.assumptions.map((assumption, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {assumption}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      {/* Action Footer */}
      {!isLoading && result && result.success && result.data && (
        <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
          <button
            type="button"
            onClick={() => onApply(result)}
            className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-all active:scale-[0.99] flex items-center justify-center gap-2 ${theme.buttonClasses}`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {theme.buttonLabel}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

export const TaskSensePage: React.FC<TaskSensePageProps> = ({ onApplyEstimate }) => {
  const { showToast } = useToast();

  const [taskDescription, setTaskDescription] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<TaskSenseExperienceLevel>('Intermediate');
  const [additionalRequirements, setAdditionalRequirements] = useState('');
  const [formError, setFormError] = useState('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState<TaskSenseCompareResponse | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnalyzing) return;

    const trimmedDesc = taskDescription.trim();
    if (!trimmedDesc) {
      setFormError('Please enter a task description to analyse.');
      return;
    }
    if (trimmedDesc.length > MAX_DESCRIPTION_CHARS) {
      setFormError(`Task description cannot exceed ${MAX_DESCRIPTION_CHARS} characters.`);
      return;
    }
    if (additionalRequirements.length > MAX_ADDITIONAL_CHARS) {
      setFormError(`Additional requirements cannot exceed ${MAX_ADDITIONAL_CHARS} characters.`);
      return;
    }

    setFormError('');
    setIsAnalyzing(true);

    try {
      const response = await api.compareTaskSense({
        taskDescription: trimmedDesc,
        experienceLevel,
        additionalRequirements: additionalRequirements.trim() || undefined,
      });

      if (response.success && response.data) {
        setResults(response.data);
        const bothFailed = !response.data.gemini.success && !response.data.groq.success;
        if (bothFailed) {
          showToast('Analysis Issue', 'Both AI providers returned errors. See details below.', 'error');
        } else {
          showToast('Analysis Complete', 'Dual AI comparison ready.', 'success');
        }
      }
    } catch (err: any) {
      showToast('Request Failed', err.message || 'Could not reach TaskSense AI service.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApplyProviderEstimate = (providerResult: TaskSenseProviderResult) => {
    if (!providerResult.data) return;
    const min = providerResult.data.estimated_hours.minimum;
    const max = providerResult.data.estimated_hours.maximum;
    const avgHours = Math.round(((min + max) / 2) * 10) / 10;

    const fullDescription = additionalRequirements.trim()
      ? `${taskDescription.trim()}\n\nAdditional Requirements:\n${additionalRequirements.trim()}`
      : taskDescription.trim();

    onApplyEstimate({
      title: deriveTaskTitle(taskDescription),
      description: fullDescription,
      estimatedHours: avgHours,
    });
  };

  const gemini = results?.gemini || null;
  const groq = results?.groq || null;

  // Build comparison summary
  const buildComparisonSummary = () => {
    if (!gemini || !groq) return null;

    let speedSummary = 'Speed comparison unavailable because one or both requests failed.';
    if (gemini.responseTimeMs > 0 && groq.responseTimeMs > 0) {
      if (gemini.responseTimeMs < groq.responseTimeMs) {
        const diff = groq.responseTimeMs - gemini.responseTimeMs;
        speedSummary = `Google Gemini responded faster (${gemini.responseTimeMs} ms vs ${groq.responseTimeMs} ms, ${diff} ms faster).`;
      } else if (groq.responseTimeMs < gemini.responseTimeMs) {
        const diff = gemini.responseTimeMs - groq.responseTimeMs;
        speedSummary = `Groq responded faster (${groq.responseTimeMs} ms vs ${gemini.responseTimeMs} ms, ${diff} ms faster).`;
      } else {
        speedSummary = `Both providers responded in ${gemini.responseTimeMs} ms.`;
      }
    }

    let timeDiffSummary = 'Time estimate comparison unavailable.';
    let difficultyEffortSummary = 'Difficulty and effort comparison unavailable.';
    let recommendationSummary = 'Recommendation comparison unavailable.';

    if (gemini.success && gemini.data && groq.success && groq.data) {
      const gMin = gemini.data.estimated_hours.minimum;
      const gMax = gemini.data.estimated_hours.maximum;
      const qMin = groq.data.estimated_hours.minimum;
      const qMax = groq.data.estimated_hours.maximum;

      const gAvg = (gMin + gMax) / 2;
      const qAvg = (qMin + qMax) / 2;
      const avgDiff = Math.round(Math.abs(gAvg - qAvg) * 10) / 10;

      if (gMin === qMin && gMax === qMax) {
        timeDiffSummary = `Both models estimated the exact same completion range (${gMin}–${gMax} hours).`;
      } else {
        timeDiffSummary = `Gemini estimated ${gMin}–${gMax} hrs (avg ${Math.round(gAvg * 10) / 10} hrs) while Groq estimated ${qMin}–${qMax} hrs (avg ${Math.round(qAvg * 10) / 10} hrs) — a ${avgDiff} hr midpoint difference.`;
      }

      const diffMatch = gemini.data.difficulty === groq.data.difficulty;
      const effortMatch = gemini.data.effort === groq.data.effort;
      if (diffMatch && effortMatch) {
        difficultyEffortSummary = `Both models agreed on Difficulty (${gemini.data.difficulty}) and Effort (${gemini.data.effort}).`;
      } else {
        difficultyEffortSummary = `Gemini rated ${gemini.data.difficulty} difficulty / ${gemini.data.effort} effort, whereas Groq rated ${groq.data.difficulty} difficulty / ${groq.data.effort} effort.`;
      }

      recommendationSummary = `Gemini provided ${gemini.data.recommendations.length} recommendations and Groq provided ${groq.data.recommendations.length} recommendations — review both lists above for complementary technical steps.`;
    }

    return {
      speedSummary,
      timeDiffSummary,
      difficultyEffortSummary,
      recommendationSummary,
    };
  };

  const summary = buildComparisonSummary();

  const comparisonRows =
    gemini && groq
      ? [
          {
            metric: 'Model Name',
            geminiVal: gemini.model || '—',
            groqVal: groq.model || '—',
          },
          {
            metric: 'Response Speed',
            geminiVal: gemini.responseTimeMs > 0 ? `${gemini.responseTimeMs} ms` : 'Failed',
            groqVal: groq.responseTimeMs > 0 ? `${groq.responseTimeMs} ms` : 'Failed',
          },
          {
            metric: 'Estimated Minimum Time',
            geminiVal: gemini.data ? `${gemini.data.estimated_hours.minimum} hrs` : '—',
            groqVal: groq.data ? `${groq.data.estimated_hours.minimum} hrs` : '—',
          },
          {
            metric: 'Estimated Maximum Time',
            geminiVal: gemini.data ? `${gemini.data.estimated_hours.maximum} hrs` : '—',
            groqVal: groq.data ? `${groq.data.estimated_hours.maximum} hrs` : '—',
          },
          {
            metric: 'Difficulty',
            geminiVal: gemini.data?.difficulty || '—',
            groqVal: groq.data?.difficulty || '—',
          },
          {
            metric: 'Effort',
            geminiVal: gemini.data?.effort || '—',
            groqVal: groq.data?.effort || '—',
          },
          {
            metric: 'Complexity',
            geminiVal: gemini.data?.complexity || '—',
            groqVal: groq.data?.complexity || '—',
          },
          {
            metric: 'Required Skills',
            geminiVal: gemini.data?.required_skills.join(', ') || '—',
            groqVal: groq.data?.required_skills.join(', ') || '—',
          },
          {
            metric: 'Required Resources',
            geminiVal: gemini.data?.required_resources.join(', ') || '—',
            groqVal: groq.data?.required_resources.join(', ') || '—',
          },
          {
            metric: 'Recommendations',
            geminiVal: gemini.data?.recommendations.map((r, i) => `${i + 1}. ${r}`).join(' | ') || '—',
            groqVal: groq.data?.recommendations.map((r, i) => `${i + 1}. ${r}`).join(' | ') || '—',
          },
        ]
      : [];

  return (
    <div className="space-y-6 pb-4">
      {/* Page Hero & Input Card */}
      <section className="spike-card p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#EEF2F6] dark:border-slate-800">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#ECF2FF] text-[#5D87FF] dark:bg-blue-950/60 dark:text-blue-300 mb-2">
              <Cpu className="w-3.5 h-3.5" />
              Understand Your Task. Estimate Your Effort.
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              TASKSENSE AI
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Analyse your tasks, estimate completion time and understand the effort required using two AI models.
            </p>
          </div>
        </div>

        <form onSubmit={handleAnalyze} className="mt-5 space-y-5">
          {/* A. Task Description */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="tasksense-description"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Task Description <span className="text-rose-500">*</span>
              </label>
              <span
                className={`text-xs font-medium ${
                  taskDescription.length > MAX_DESCRIPTION_CHARS
                    ? 'text-rose-500'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {taskDescription.length} / {MAX_DESCRIPTION_CHARS}
              </span>
            </div>
            <textarea
              id="tasksense-description"
              rows={4}
              maxLength={MAX_DESCRIPTION_CHARS}
              value={taskDescription}
              onChange={(e) => {
                setTaskDescription(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Describe the task in detail (e.g., Build a responsive user profile settings page with avatar upload, form validation, and Firestore persistence)..."
              className={`w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#5D87FF] transition-all resize-y ${
                formError
                  ? 'border-rose-400 dark:border-rose-500/80'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            />
            {formError && (
              <p className="text-xs text-rose-500 mt-1.5 font-medium">{formError}</p>
            )}
          </div>

          {/* B. Experience Level & C. Additional Requirements */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                Experience Level
              </label>
              <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
                {EXPERIENCE_LEVELS.map((level) => {
                  const isSelected = experienceLevel === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setExperienceLevel(level)}
                      className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border text-left transition-all flex items-center justify-between ${
                        isSelected
                          ? 'bg-[#ECF2FF] dark:bg-blue-950/60 border-[#5D87FF] text-[#5D87FF] dark:text-blue-300 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <span>{level}</span>
                      {isSelected && (
                        <span className="w-2 h-2 rounded-full bg-[#5D87FF] shrink-0 hidden sm:inline-block" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-8">
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="tasksense-additional"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                >
                  Additional Requirements (Optional)
                </label>
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  {additionalRequirements.length} / {MAX_ADDITIONAL_CHARS}
                </span>
              </div>
              <textarea
                id="tasksense-additional"
                rows={4}
                maxLength={MAX_ADDITIONAL_CHARS}
                value={additionalRequirements}
                onChange={(e) => setAdditionalRequirements(e.target.value)}
                placeholder="Deadline or time constraints, specific project requirements, available resources, or other useful context..."
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#5D87FF] transition-all resize-y"
              />
            </div>
          </div>

          {/* D. Main Action Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Both Google Gemini and Groq receive the exact same prompt simultaneously.
            </p>
            <button
              type="submit"
              disabled={isAnalyzing}
              className="w-full sm:w-auto px-6 py-3 bg-[#5D87FF] hover:bg-[#4570EA] disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99] text-white text-sm font-semibold rounded-xl shadow-md shadow-[#5D87FF]/25 transition-all flex items-center justify-center gap-2"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analysing Simultaneously...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Analyse with Gemini & Groq
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Side-by-Side Comparison Cards */}
      {(isAnalyzing || results) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <ProviderResultCard
            provider="gemini"
            isLoading={isAnalyzing}
            result={gemini}
            onApply={handleApplyProviderEstimate}
          />
          <ProviderResultCard
            provider="groq"
            isLoading={isAnalyzing}
            result={groq}
            onApply={handleApplyProviderEstimate}
          />
        </section>
      )}

      {/* Comparison Report Section */}
      {!isAnalyzing && results && (
        <section className="spike-card p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#EEF2F6] dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[#5D87FF]">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                  TASKSENSE AI – COMPARISON REPORT
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Side-by-side metrics from actual API responses. Evaluate accuracy, clarity, and relevance independently.
                </p>
              </div>
            </div>
          </div>

          {/* Comparison Summary */}
          {summary && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Response Speed
                </span>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  {summary.speedSummary}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Time Estimate Difference
                </span>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  {summary.timeDiffSummary}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Difficulty & Effort
                </span>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  {summary.difficultyEffortSummary}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Recommendations Overview
                </span>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  {summary.recommendationSummary}
                </p>
              </div>
            </div>
          )}

          {/* Desktop/Tablet Comparison Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-[#EEF2F6] dark:border-slate-800">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-[#EEF2F6] dark:border-slate-800">
                  <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 w-1/5">
                    Metric
                  </th>
                  <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 w-2/5">
                    Google Gemini
                  </th>
                  <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 w-2/5">
                    Groq
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6] dark:divide-slate-800 text-xs sm:text-sm">
                {comparisonRows.map((row) => (
                  <tr
                    key={row.metric}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200 align-top">
                      {row.metric}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 align-top break-words">
                      {row.geminiVal}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 align-top break-words">
                      {row.groqVal}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile-Friendly Stacked Comparison */}
          <div className="md:hidden space-y-3">
            {comparisonRows.map((row) => (
              <div
                key={row.metric}
                className="p-3.5 rounded-xl border border-[#EEF2F6] dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  {row.metric}
                </div>
                <div className="grid grid-cols-1 gap-1.5 text-xs">
                  <div className="p-2 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
                    <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-0.5">
                      Google Gemini
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 break-words">
                      {row.geminiVal}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 block mb-0.5">
                      Groq
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 break-words">
                      {row.groqVal}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Developer Attribution Footer */}
      <footer className="pt-4 pb-2 text-center">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tracking-wide">
          IMPROVISED by Krishna Singh Raghuvanshi
        </p>
      </footer>
    </div>
  );
};
