import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { UsageReport, UsageMember, MemberActivity, RecentMember } from '../../../types/adminUsage';
import { AdminStatsCard, AdminTable, type Column } from '../common';
import { ContentCharts, SummaryCharts } from './UsageCharts';
import { timestamp, duration, numberText } from './format';

interface Props {
  report: UsageReport;
  tab: string;
  page: number;
  onPage: (page: number) => void;
  onMember: (member: UsageMember) => void;
}

export function UsageResults({ report, tab, page, onPage, onMember }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'adminUsage' });
  const code = (value: string) => t(`code.${value}`, { defaultValue: value });
  const recent: Column<RecentMember>[] = [
    { key: 'nickname', header: t('nickname'), className: 'text-left', render: item =>
      <button type="button" className="bg-transparent px-0 py-1 font-semibold text-violet-200 underline decoration-violet-400/40 underline-offset-4 hover:text-white"
        onClick={() => onMember(item)} aria-label={t('history', { name: item.nickname })}>{item.nickname}</button> },
    { key: 'lastSeenAt', header: t('lastSeen'), render: item => timestamp(item.lastSeenAt) },
    { key: 'device', header: t('device'), render: item => code(item.device) },
    { key: 'browser', header: t('browser'), render: item => code(item.browser) },
  ];
  const empty = t('empty');
  const total = 'total' in report.data ? report.data.total : 0;
  const pages = Math.ceil(total / 20);
  const subtitle = (value: string | null) => (
    <p className="text-xs text-slate-400">{value ? t('trackingSince', { date: timestamp(value) }) : t('awaiting')}</p>
  );

  function renderReport() {
    switch (report.type) {
      case 'live': {
        const { members, guests, asOf, recent: activeMembers } = report.data;
        return <>
          <div className="grid gap-3 sm:grid-cols-2">
            <AdminStatsCard title={t('activeMembers')} value={numberText(members)} color="green" />
            <AdminStatsCard title={t('guestVisits')} value={numberText(guests)} color="cyan" />
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
            <h3 className="font-semibold text-slate-100">{t('recentActivity')}</h3>
            <span className="text-xs text-slate-400">{t('refreshed', { time: timestamp(asOf) })}</span>
          </div>
          <AdminTable<RecentMember> columns={recent} data={activeMembers} emptyMessage={t('noActive')} keyExtractor={item => item.userId} />
        </>;
      }
      case 'members':
        return <AdminTable<MemberActivity> data={report.data.items} emptyMessage={empty} keyExtractor={item => item.userId} columns={[
          recent[0],
          { key: 'active', header: t('status'), render: item => item.active
            ? <span className="rounded-md bg-emerald-400/10 px-2 py-1 text-emerald-300">{t('online')}</span>
            : <span className="text-slate-400">{t('offline')}</span> },
          { key: 'visits', header: t('visits'), render: item => numberText(item.visits) },
          { key: 'visitDays', header: t('visitDays') },
          ...recent.slice(1),
        ]} />;
      case 'visits':
        return <AdminTable data={report.data.items} emptyMessage={empty} keyExtractor={(_, i) => i} columns={[
          { key: 'startedAt', header: t('startedAt'), render: item => timestamp(item.startedAt) },
          { key: 'lastSeenAt', header: t('lastSeen'), render: item => timestamp(item.lastSeenAt) },
          { key: 'activeSeconds', header: t('duration'), render: item => duration(item.activeSeconds) },
          { key: 'device', header: t('device'), render: item => code(item.device) },
          { key: 'browser', header: t('browser'), render: item => code(item.browser) },
          { key: 'source', header: t('source'), render: item => code(item.source) },
        ]} />;
      case 'inactive':
        return <>
          {subtitle(report.data.trackingSince)}
          <AdminTable data={report.data.items} emptyMessage={empty} keyExtractor={item => item.userId} columns={[
            { key: 'nickname', header: t('nickname'), className: 'text-left' },
            { key: 'createdAt', header: t('createdAt'), render: item => timestamp(item.createdAt) },
            { key: 'lastSeenAt', header: t('lastSeen'), render: item => item.lastSeenAt ? timestamp(item.lastSeenAt) : t('unknown') },
          ]} />
        </>;
      case 'security':
        return <>
          <div className="grid gap-3 sm:grid-cols-3">
            <AdminStatsCard title={t('failures')} value={numberText(report.data.failures)} color="orange" />
            <AdminStatsCard title={t('abnormal')} value={numberText(report.data.abnormal)} color="red" />
            <AdminStatsCard title={t('blocks')} value={numberText(report.data.blocks)} color="purple" />
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="font-semibold">{t('events')}</h3>
            <Link className="text-violet-200 hover:text-white" to="/admin/ips">{t('manageBlocks')} →</Link>
          </div>
          <AdminTable data={report.data.items} emptyMessage={empty} keyExtractor={(_, i) => i} columns={[
            { key: 'occurredAt', header: t('occurredAt'), render: item => timestamp(item.occurredAt) },
            { key: 'kind', header: t('kind') },
            { key: 'detail', header: t('detail'), className: 'text-left whitespace-normal min-w-48' },
          ]} />
        </>;
      case 'summary':
        return <>
          {subtitle(report.data.trackingSince)}
          <SummaryCharts data={report.data} tab={tab} />
        </>;
      case 'content':
        return <ContentCharts data={report.data} />;
    }
  }

  return (
    <div className="space-y-4 text-slate-200 [&_table]:whitespace-nowrap [&_table]:text-center">
      {renderReport()}
      {'total' in report.data && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-slate-400" role="status">{t('total', { total: numberText(total) })}</span>
          {(pages > 1 || page > 0) && (
            <div className="flex items-center gap-3">
              <button className="bg-white/5 px-3 py-2 disabled:opacity-40" disabled={page === 0} onClick={() => onPage(page - 1)}>{t('prev')}</button>
              <span>{page + 1} / {Math.max(pages, 1)}</span>
              <button className="bg-white/5 px-3 py-2 disabled:opacity-40" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>{t('next')}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
