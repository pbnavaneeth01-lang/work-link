/**
 * @file EmployerPerformanceDashboard.tsx
 * @description Employer analytics dashboard powered by Recharts.
 * Visualizes chronological job posting trends, worker interest & capacity across categories,
 * and live hiring pipeline metrics derived from WorkLinkContext jobs & applications.
 */

import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  Users,
  CheckCircle2,
  Star,
  BarChart3,
  PieChart as PieChartIcon,
  CalendarRange,
  Plus,
} from 'lucide-react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { TranslatedText } from '../../context/LanguageContext';
import type { JobListing } from '../../types';

type DashboardScope = 'mine' | 'market';
type StatusFilter = 'all' | 'open';

interface TrendPoint {
  dateLabel: string;
  sortKey: string;
  postings: number;
  workerInterest: number;
  spotsFilled: number;
  spotsTotal: number;
}

interface CategoryInterestPoint {
  category: string;
  openSpots: number;
  spotsFilled: number;
  applicants: number;
  workerInterest: number;
  avgDailyPay: number;
}

function estimateDailyPayInr(job: JobListing): number {
  if (job.payType === 'hourly') return Math.round(job.payRateInr * 8);
  return Math.round(job.payRateInr);
}

function formatShortDate(rawDate: string): string {
  const clean = (rawDate || '').slice(0, 10);
  const parsed = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return clean || 'Recent';
  return parsed.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export const EmployerPerformanceDashboard: React.FC<{
  onOpenPostJob?: () => void;
}> = ({ onOpenPostJob }) => {
  const { jobs, applications, currentUser, darkMode } = useWorkLink();

  const ownedJobsCount = useMemo(
    () =>
      currentUser
        ? jobs.filter((j) => (j.employerId || j.employer.id) === currentUser.uid).length
        : 0,
    [jobs, currentUser]
  );

  // Automatically show Marketplace Overview if the active account has not posted shifts yet,
  // while letting users toggle freely between their own postings and overall marketplace trends.
  const [scope, setScope] = useState<DashboardScope>(() =>
    ownedJobsCount > 0 ? 'mine' : 'market'
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const chartColors = useMemo(
    () => ({
      grid: darkMode ? '#1e293b' : '#e2e8f0',
      tick: darkMode ? '#94a3b8' : '#64748b',
      tooltipBg: darkMode ? '#0f172a' : '#ffffff',
      tooltipBorder: darkMode ? '#334155' : '#e2e8f0',
      tooltipText: darkMode ? '#f8fafc' : '#0f172a',
      cursorFill: darkMode ? 'rgba(30, 41, 59, 0.55)' : 'rgba(241, 245, 249, 0.8)',
    }),
    [darkMode]
  );

  const scopedJobs = useMemo(() => {
    const base =
      scope === 'mine' && currentUser
        ? jobs.filter((j) => (j.employerId || j.employer.id) === currentUser.uid)
        : jobs;
    return statusFilter === 'open' ? base.filter((j) => j.status === 'open') : base;
  }, [jobs, currentUser, scope, statusFilter]);

  const scopedJobIds = useMemo(() => new Set(scopedJobs.map((j) => j.id)), [scopedJobs]);

  const scopedApps = useMemo(() => {
    if (scope === 'mine' && currentUser) {
      return applications.filter(
        (a) => a.employerId === currentUser.uid || scopedJobIds.has(a.jobId)
      );
    }
    return applications.filter(
      (a) => statusFilter === 'all' || scopedJobIds.has(a.jobId)
    );
  }, [applications, currentUser, scope, statusFilter, scopedJobIds]);

  // Headline KPI metrics derived strictly from live state
  const kpis = useMemo(() => {
    const totalSpots = scopedJobs.reduce((sum, j) => sum + (j.spotsTotal || 0), 0);
    const totalFilled = scopedJobs.reduce((sum, j) => sum + (j.spotsFilled || 0), 0);
    const totalApplicants = scopedApps.length;
    const totalInterestSignals = totalFilled + totalApplicants;

    const fillRatePct = totalSpots > 0 ? (totalFilled / totalSpots) * 100 : 0;

    const approvedOrDone = scopedApps.filter(
      (a) =>
        a.status === 'approved' ||
        a.status === 'shift_started' ||
        a.status === 'shift_completed'
    ).length;
    const conversionPct = totalApplicants > 0 ? (approvedOrDone / totalApplicants) * 100 : fillRatePct;

    const ratedJobs = scopedJobs.map((j) => j.employer.rating).filter((r) => r > 0);
    const workerEmployerRatings = scopedApps
      .filter((a) => a.status === 'shift_completed' && typeof a.workerRatingGiven === 'number')
      .map((a) => a.workerRatingGiven as number);
    const completedAppRatings = scopedApps
      .filter((a) => a.status === 'shift_completed' && typeof a.ratingGiven === 'number')
      .map((a) => a.ratingGiven as number);
    const allRatings =
      workerEmployerRatings.length > 0
        ? workerEmployerRatings
        : ratedJobs.length > 0
        ? ratedJobs
        : completedAppRatings;
    const avgRating =
      allRatings.length > 0
        ? (allRatings.reduce((sum, r) => sum + r, 0) / allRatings.length).toFixed(2)
        : '—';

    const avgDailyPay =
      scopedJobs.length > 0
        ? Math.round(
            scopedJobs.reduce((sum, j) => sum + estimateDailyPayInr(j), 0) / scopedJobs.length
          )
        : 0;

    return {
      jobCount: scopedJobs.length,
      totalSpots,
      totalFilled,
      totalApplicants,
      totalInterestSignals,
      fillRatePct: fillRatePct.toFixed(1),
      conversionPct: conversionPct.toFixed(1),
      avgRating,
      avgDailyPay,
    };
  }, [scopedJobs, scopedApps]);

  // Chronological Job Posting Trends & Worker Interest timeline
  const trendData: TrendPoint[] = useMemo(() => {
    const byDate = new Map<
      string,
      { postings: number; workerInterest: number; spotsFilled: number; spotsTotal: number }
    >();

    const ensureBucket = (key: string) => {
      const existing = byDate.get(key);
      if (existing) return existing;
      const fresh = { postings: 0, workerInterest: 0, spotsFilled: 0, spotsTotal: 0 };
      byDate.set(key, fresh);
      return fresh;
    };

    scopedJobs.forEach((job) => {
      const key = (job.createdAt || new Date().toISOString()).slice(0, 10);
      const bucket = ensureBucket(key);
      bucket.postings += 1;
      bucket.spotsFilled += job.spotsFilled || 0;
      bucket.spotsTotal += job.spotsTotal || 0;
      bucket.workerInterest += job.spotsFilled || 0;
    });

    scopedApps.forEach((app) => {
      const key = (app.appliedAt || new Date().toISOString()).slice(0, 10);
      const bucket = ensureBucket(key);
      bucket.workerInterest += 1;
    });

    const sortedKeys = Array.from(byDate.keys()).sort();
    return sortedKeys.map((key) => {
      const item = byDate.get(key)!;
      return {
        sortKey: key,
        dateLabel: formatShortDate(key),
        postings: item.postings,
        workerInterest: item.workerInterest,
        spotsFilled: item.spotsFilled,
        spotsTotal: item.spotsTotal,
      };
    });
  }, [scopedJobs, scopedApps]);

  // Category-level Worker Interest vs Shift Capacity comparison
  const categoryData: CategoryInterestPoint[] = useMemo(() => {
    const map = new Map<
      string,
      { openSpots: number; spotsFilled: number; applicants: number; paySum: number; count: number }
    >();

    scopedJobs.forEach((job) => {
      const prev = map.get(job.category) || {
        openSpots: 0,
        spotsFilled: 0,
        applicants: 0,
        paySum: 0,
        count: 0,
      };
      const jobApplicants = scopedApps.filter((a) => a.jobId === job.id).length;
      const remaining = Math.max(0, (job.spotsTotal || 0) - (job.spotsFilled || 0));
      map.set(job.category, {
        openSpots: prev.openSpots + remaining,
        spotsFilled: prev.spotsFilled + (job.spotsFilled || 0),
        applicants: prev.applicants + jobApplicants,
        paySum: prev.paySum + estimateDailyPayInr(job),
        count: prev.count + 1,
      });
    });

    return Array.from(map.entries())
      .map(([category, stats]) => ({
        category,
        openSpots: stats.openSpots,
        spotsFilled: stats.spotsFilled,
        applicants: stats.applicants,
        workerInterest: stats.spotsFilled + stats.applicants,
        avgDailyPay: stats.count > 0 ? Math.round(stats.paySum / stats.count) : 0,
      }))
      .sort((a, b) => b.workerInterest - a.workerInterest);
  }, [scopedJobs, scopedApps]);

  // Hiring Pipeline breakdown for Donut Chart
  const statusData = useMemo(() => {
    const counts = {
      pending: 0,
      approved: 0,
      started: 0,
      completed: 0,
      rejected: 0,
      cancelled: 0,
    };

    scopedApps.forEach((app) => {
      if (app.status === 'pending') counts.pending++;
      else if (app.status === 'approved') counts.approved++;
      else if (app.status === 'shift_started') counts.started++;
      else if (app.status === 'shift_completed') counts.completed++;
      else if (app.status === 'rejected') counts.rejected++;
      else if (app.status === 'cancelled') counts.cancelled++;
    });

    return [
      { name: 'Pending Review', value: counts.pending, color: '#f59e0b' },
      { name: 'Approved', value: counts.approved, color: '#10b981' },
      { name: 'On Shift', value: counts.started, color: '#0ea5e9' },
      { name: 'Completed', value: counts.completed, color: '#14b8a6' },
      { name: 'Declined', value: counts.rejected, color: '#94a3b8' },
      { name: 'Cancelled', value: counts.cancelled, color: '#f43f5e' },
    ].filter((entry) => entry.value > 0);
  }, [scopedApps]);

  return (
    <section
      aria-label="Job Posting Trends and Worker Interest Analytics"
      className="space-y-6"
    >
      {/* Section Header & Interactive Scope Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white">
              <TranslatedText text="Posting Trends & Worker Interest" />
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {scope === 'mine' ? 'Your active job listings' : 'Live platform shift activity'} ·{' '}
            <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-300">
              {kpis.jobCount}
            </span>{' '}
            postings ·{' '}
            <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-300">
              {kpis.totalSpots}
            </span>{' '}
            total spots
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Segmented Control */}
          <div
            role="group"
            aria-label="Analytics data scope"
            className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                scope === 'mine'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              My Postings ({ownedJobsCount})
            </button>
            <button
              type="button"
              onClick={() => setScope('market')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                scope === 'market'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Marketplace ({jobs.length})
            </button>
          </div>

          {/* Shift Status Filter */}
          <div
            role="group"
            aria-label="Shift status filter"
            className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                statusFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Shifts
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('open')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                statusFilter === 'open'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Open Only
            </button>
          </div>
        </div>
      </div>

      {/* Empty State when user explicitly selects "My Postings" with 0 jobs */}
      {scopedJobs.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center space-y-3">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            No shifts posted under your account yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Post a job shift to track applicant trends for your own worksites, or switch back to Marketplace Overview to inspect category-wide worker demand.
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            {onOpenPostJob && (
              <button
                type="button"
                onClick={onOpenPostJob}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-xl transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Post First Job</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setScope('market')}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
            >
              View Marketplace Trends
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Headline KPI Strip (clean single elevation, tabular figures) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-medium">
                <span><TranslatedText text="Worker Interest Signals" /></span>
                <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="text-3xl font-bold font-display text-slate-900 dark:text-white tabular-nums">
                {kpis.totalInterestSignals}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                {kpis.totalFilled} filled · {kpis.totalApplicants} direct applications
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-medium">
                <span><TranslatedText text="Shift Fill & Conversion" /></span>
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              </div>
              <div className="text-3xl font-bold font-display text-slate-900 dark:text-white tabular-nums">
                {kpis.fillRatePct}%
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                {kpis.totalFilled}/{kpis.totalSpots} spots filled · {kpis.conversionPct}% approval rate
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-medium">
                <span><TranslatedText text="Avg. Wage & Employer Rating" /></span>
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
              </div>
              <div className="text-3xl font-bold font-display text-slate-900 dark:text-white tabular-nums flex items-baseline gap-2">
                <span>₹{kpis.avgDailyPay.toLocaleString('en-IN')}</span>
                <span className="text-sm font-medium text-slate-400">/day avg</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                {kpis.avgRating === '—'
                  ? 'No employer ratings recorded yet'
                  : `Employer rating ${kpis.avgRating}/5.0 across rated shifts`}
              </div>
            </div>
          </div>

          {/* Primary Trend Visualization: Job Posting Trends & Worker Interest Over Time */}
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarRange className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span><TranslatedText text="Job Posting & Worker Interest Timeline" /></span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Daily comparison of newly posted shifts against worker interest signals and filled spots
                </p>
              </div>
            </div>

            <div className="h-[260px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={trendData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="wlInterestGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="wlPostingsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartColors.grid} />
                  <XAxis
                    dataKey="dateLabel"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: chartColors.tick }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: chartColors.tick }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: `1px solid ${chartColors.tooltipBorder}`,
                      boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
                      backgroundColor: chartColors.tooltipBg,
                      color: chartColors.tooltipText,
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    iconType="circle"
                    wrapperStyle={{ fontSize: '11px', paddingBottom: '12px', color: chartColors.tick }}
                  />
                  <Area
                    type="monotone"
                    dataKey="workerInterest"
                    name="Worker Interest"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#wlInterestGrad)"
                    activeDot={{ r: 5 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="postings"
                    name="Job Postings"
                    stroke="#0ea5e9"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#wlPostingsGrad)"
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Secondary Charts Grid: Worker Interest by Category + Hiring Funnel */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Worker Interest vs Open Capacity by Category */}
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="mb-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span><TranslatedText text="Worker Interest vs Open Spots by Category" /></span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Comparing filled & applied worker interest against remaining open shift capacity
                </p>
              </div>

              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={categoryData}
                    margin={{ top: 5, right: 12, left: -12, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartColors.grid} />
                    <XAxis
                      dataKey="category"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: chartColors.tick }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: chartColors.tick }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
                        backgroundColor: chartColors.tooltipBg,
                        color: chartColors.tooltipText,
                        fontSize: '12px',
                      }}
                      cursor={{ fill: chartColors.cursorFill }}
                    />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      iconType="circle"
                      wrapperStyle={{ fontSize: '11px', paddingBottom: '10px', color: chartColors.tick }}
                    />
                    <Bar
                      dataKey="workerInterest"
                      name="Worker Interest"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                      barSize={22}
                    />
                    <Bar
                      dataKey="openSpots"
                      name="Remaining Spots"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                      barSize={22}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Application Pipeline Status Breakdown */}
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="mb-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <PieChartIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span><TranslatedText text="Applicant Pipeline Breakdown" /></span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Current distribution of worker applications from review through shift completion
                </p>
              </div>

              {statusData.length === 0 ? (
                <div className="h-[260px] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                  No applicant pipeline activity recorded yet for this view.
                </div>
              ) : (
                <div className="h-[260px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={statusData}
                        cx="50%"
                        cy="46%"
                        innerRadius={58}
                        outerRadius={84}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {statusData.map((entry, index) => (
                          <Cell key={`status-cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: `1px solid ${chartColors.tooltipBorder}`,
                          boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
                          backgroundColor: chartColors.tooltipBg,
                          color: chartColors.tooltipText,
                          fontSize: '12px',
                        }}
                      />
                      <Legend
                        verticalAlign="bottom"
                        align="center"
                        iconType="circle"
                        wrapperStyle={{ fontSize: '11px', paddingTop: '8px', color: chartColors.tick }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
};
