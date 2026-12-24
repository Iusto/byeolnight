import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { AdminPageHeader, AdminSearchFilter } from '../../components/admin/common';
import { UsageResults } from '../../components/admin/usage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { getUsageReport } from '../../lib/api/admin';
import type { Interval, Period, UsageFilter, UsageMember } from '../../types/adminUsage';

const tabs = ['live', 'members', 'trends', 'content', 'devices', 'sources', 'times', 'inactive', 'security'] as const;
type Tab = typeof tabs[number];

export default function AdminUsagePage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'adminUsage' });
  const [params, setParams] = useSearchParams();
  const tab = tabs.find(value => value === params.get('tab')) ?? 'live';
  const [days, setDays] = useState<Period>(30);

  return (
    <div className="mx-auto max-w-screen-xl space-y-5 text-gray-100">
      <AdminPageHeader title={t('title')} description={t('intro')} />
      <div role="tablist" aria-label={t('title')} className="flex flex-wrap gap-1 rounded-xl border border-violet-400/20 bg-slate-950/40 p-1.5">
        {tabs.map((value, index) => (
          <button
            key={value} type="button" role="tab" id={`tab-${value}`} aria-controls="usage-panel"
            aria-selected={tab === value} tabIndex={tab === value ? 0 : -1}
            onClick={() => setParams({ tab: value })}
            onKeyDown={event => {
              const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
              if (target === undefined) return;
              event.preventDefault();
              const next = tabs[(target + tabs.length) % tabs.length];
              setParams({ tab: next }, { replace: true });
              document.getElementById(`tab-${next}`)?.focus();
            }}
            className="flex-auto rounded-lg bg-transparent px-3 py-2 text-sm text-slate-300 hover:bg-white/5 aria-selected:bg-violet-600 aria-selected:font-semibold aria-selected:text-white"
          >
            {value === 'live' && <span className="mr-2 inline-block size-2 rounded-full bg-emerald-300" />}
            {t(`tab.${value}`)}
          </button>
        ))}
      </div>
      <UsagePanel key={tab} tab={tab} days={days} setDays={setDays} />
    </div>
  );
}

function UsagePanel({ tab, days, setDays }: { tab: Tab; days: Period; setDays: (days: Period) => void }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'adminUsage' });
  const [interval, setIntervalUnit] = useState<Interval>('DAY');
  const [threshold, setThreshold] = useState<Period>(30);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const [member, selectMember] = useState<UsageMember | null>(null);
  const [visitPage, setVisitPage] = useState(0);

  useEffect(() => {
    if (search.trim() === q) return;
    const timer = window.setTimeout(() => {
      setPage(0);
      setQuery(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, q]);

  function getFilter(): UsageFilter {
    if (member) return { type: 'visits', days, userId: member.userId, page: visitPage };
    switch (tab) {
      case 'live': return { type: tab };
      case 'members': return { type: tab, q, days, page };
      case 'inactive': return { type: tab, q, threshold, page };
      case 'security': return { type: tab, days, page };
      case 'content': return { type: tab, days };
      default: return { type: 'summary', days, interval };
    }
  }
  const filter = getFilter();
  const report = useQuery({
    queryKey: ['admin', 'usage', filter],
    queryFn: ({ signal }) => getUsageReport(filter, signal),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: filter.type === 'live' ? 30_000 : false,
    retry: false,
  });

  return (
    <section id="usage-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}
      className="space-y-4 text-sm tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {member && <button className="bg-violet-400/10 px-3 py-2 text-violet-200" onClick={() => selectMember(null)}>← {t('back')}</button>}
          <h2 className="text-lg font-semibold text-white">
            {member ? t('history', { name: member.nickname }) : t(`tab.${tab}`)}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {tab === 'trends' && (
            <select aria-label={t('interval')} value={interval} onChange={event => setIntervalUnit(event.target.value as Interval)}
              className="rounded-lg border border-white/15 bg-slate-800 px-3 py-2 text-slate-100">
              {['DAY', 'WEEK', 'MONTH'].map(value => <option key={value} value={value}>{t(value)}</option>)}
            </select>
          )}
          {filter.type !== 'live' && (
            <select aria-label={t('period')} value={tab === 'inactive' ? threshold : days}
              className="rounded-lg border border-white/15 bg-slate-800 px-3 py-2 text-slate-100"
              onChange={event => {
                const value = Number(event.target.value) as Period;
                if (tab === 'inactive') setThreshold(value);
                else setDays(value);
                setPage(0);
                setVisitPage(0);
              }}>
              {[7, 30, 90].map(value => (
                <option key={value} value={value}>{t(tab === 'inactive' ? 'threshold' : 'recent', { days: value })}</option>
              ))}
            </select>
          )}
          <button className="flex items-center gap-2 rounded-lg border border-purple-400/25 bg-purple-400/10 px-3 py-2 text-purple-200 hover:bg-purple-400/20 disabled:opacity-60"
            disabled={report.isFetching} onClick={() => void report.refetch()}>
            <span aria-hidden className={report.isFetching ? 'motion-safe:animate-spin' : ''}>↻</span>{t('refresh')}
          </button>
        </div>
      </div>
      <p className="text-slate-300">{t(`help.${member ? 'visits' : tab}`)}</p>
      {!member && (tab === 'members' || tab === 'inactive') &&
        <AdminSearchFilter searchValue={search} onSearchChange={setSearch} searchPlaceholder={t('search')} maxLength={8} />}
      {report.isError || report.isPaused ? (
        <p role="alert" className="rounded-xl border border-rose-400/25 bg-rose-400/10 p-5 text-rose-200">{t('error')}</p>
      ) : report.isPending ? (
        <div role="status" className="[&>div]:min-h-48 [&>div]:rounded-xl"><LoadingSpinner message={t('loading')} /></div>
      ) : (
        <UsageResults report={report.data} tab={tab} page={member ? visitPage : page}
          onPage={member ? setVisitPage : setPage} onMember={selected => { selectMember(selected); setVisitPage(0); }} />
      )}
    </section>
  );
}
