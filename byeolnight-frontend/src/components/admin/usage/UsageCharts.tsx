import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Breakdown, ContentUsage, Trend, UsageSummary } from '../../../types/adminUsage';
import { useObservatoryCatalog } from '../../../hooks/useObservatoryCatalog';
import { AdminStatsCard, AdminTable } from '../common';
import { duration, numberText, percent } from './format';

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-4 rounded-xl border border-purple-400/20 bg-[#1f2336]/80 p-4 sm:p-5">
      <h3 className="font-semibold text-white">{title}</h3>
      {children}
    </section>
  );
}

function Bars({ rows, share = false }: { rows: Breakdown[]; share?: boolean }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'adminUsage' });
  const scale = share ? rows.reduce((sum, row) => sum + row.count, 0) : Math.max(0, ...rows.map(row => row.count));
  if (!scale) return <p className="py-6 text-center text-slate-400">{t('empty')}</p>;
  return (
    <ol className="space-y-3">
      {rows.map(({ label, count }, index) => (
        <li key={index}>
          <div className="mb-1 flex justify-between gap-2">
            <span className="break-words">{label}</span>
            <span className="shrink-0 font-medium text-slate-100">
              {numberText(count)} {share && <span className="ml-1 text-slate-400">{percent(count, scale)}</span>}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-700/80">
            <div style={{ width: percent(count, scale) }} className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400" />
          </div>
        </li>
      ))}
    </ol>
  );
}

function TrendChart({ rows }: { rows: Trend[] }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'adminUsage' });
  const metrics = ['visits', 'members', 'guests'] as const;
  const [metric, setMetric] = useState<typeof metrics[number]>('visits');
  const [selected, setSelected] = useState<number | null>(null);
  const cursor = selected ?? rows.length - 1;
  const point = rows[cursor];
  const max = Math.max(1, ...rows.map(row => row[metric]));
  if (!point) return null;
  return (
    <Panel title={t('trend')}>
      <div className="flex flex-wrap gap-1">
        {metrics.map(key => (
          <button key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}
            className="rounded-full bg-transparent px-3 py-1.5 text-slate-300 hover:bg-white/5 aria-pressed:bg-violet-400/20 aria-pressed:text-violet-100">
            {t(key)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <time dateTime={point.date}>{point.date}</time>
        <span>{t(metric)} <strong className="ml-1 text-xl text-cyan-300">{numberText(point[metric])}</strong></span>
      </div>
      <div className="flex gap-3">
        <div aria-hidden className="flex h-40 flex-col justify-between text-right text-xs text-slate-400">
          <span>{numberText(max)}</span><span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div aria-hidden className="flex h-40 border-y border-white/10 bg-slate-950/20">
            {rows.map((row, i) => (
              <div key={row.date} className={`flex min-w-0 flex-1 items-end justify-center ${cursor === i ? 'bg-white/10' : ''}`}
                onPointerEnter={() => setSelected(i)} onPointerDown={() => setSelected(i)}>
                <div className={`w-4/5 max-w-16 rounded-t-sm ${cursor === i ? 'bg-cyan-300' : 'bg-gradient-to-t from-violet-600 to-violet-400'}`}
                  style={{ height: percent(row[metric], max), minHeight: row[metric] ? 2 : 0 }} />
              </div>
            ))}
          </div>
          {rows.length > 1 && <>
            <input type="range" min={0} max={rows.length - 1} value={cursor} onChange={event => setSelected(Number(event.target.value))}
              aria-label={t('trend')} aria-valuetext={`${point.date}, ${t(metric)} ${numberText(point[metric])}`}
              className="mt-2 w-full cursor-pointer accent-cyan-400" />
            <div className="flex justify-between text-xs text-slate-400">
              <span>{rows[0].date}</span><span>{rows[rows.length - 1].date}</span>
            </div>
          </>}
        </div>
      </div>
      <p className="text-xs leading-5 text-slate-400">{t('bucketNote')}</p>
    </Panel>
  );
}

function Hours({ rows }: { rows: UsageSummary['hours'] }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'adminUsage' });
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const row of rows) grid[row.day - 1][row.hour] = row.count;
  const max = Math.max(1, ...rows.map(row => row.count));
  return (
    <Panel title={t('hourly')}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th scope="col" className="sr-only">{t('weekday')}</th>
              {grid[0].map((_, hour) => <th scope="col" key={hour} className="py-2 font-normal text-slate-300">{String(hour).padStart(2, '0')}</th>)}
            </tr>
          </thead>
          <tbody>
            {grid.map((row, day) => (
              <tr key={day}>
                <th scope="row" className="pr-2 text-slate-300">{t(`weekday${day + 1}`)}</th>
                {row.map((value, hour) => (
                  <td key={hour} className="rounded bg-white/5 px-1 py-2.5 text-slate-100"
                    style={value ? { backgroundColor: `rgba(124, 58, 237, ${0.2 + 0.8 * value / max})` } : undefined}>
                    {value ? numberText(value) : <span className="text-slate-500">0</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function SummaryCharts({ data, tab }: { data: UsageSummary; tab: string }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'adminUsage' });
  const translate = (rows: Breakdown[]) => rows.map(({ label, count }) => ({
    label: t(`code.${label}`, { defaultValue: label }), count,
  }));
  const average = <AdminStatsCard title={t('average')} value={duration(data.averageSeconds)} color="cyan" />;
  if (!data.visits && tab !== 'trends') return <Panel title={t('empty')}>{t('noVisits')}</Panel>;
  if (tab === 'devices') return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title={t('device')}><Bars rows={translate(data.devices)} share /></Panel>
      <Panel title={t('browser')}><Bars rows={translate(data.browsers)} share /></Panel>
    </div>
  );
  if (tab === 'sources') return <Panel title={t('source')}><Bars rows={translate(data.sources)} share /></Panel>;
  if (tab === 'times') return <>{average}<Hours rows={data.hours} /></>;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatsCard title={t('visits')} value={numberText(data.visits)} />
        <AdminStatsCard title={t('members')} value={numberText(data.members)} color="green" />
        <AdminStatsCard title={t('guests')} value={numberText(data.guests)} color="blue" />
        {average}
      </div>
      {data.visits ? <TrendChart rows={data.trend} /> : <p>{t('noVisits')}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={t('memberSplit')}>
          <Bars rows={[
            { label: t('newMembers'), count: data.newMembers },
            { label: t('returningMembers'), count: data.returningMembers },
          ]} share />
          <p className="text-xs leading-5 text-slate-400">{t('memberNote')}</p>
        </Panel>
        <Panel title={t('participation')}>
          <Bars rows={[
            { label: t('authors'), count: data.authors },
            { label: t('readers'), count: data.members - data.authors },
          ]} share />
        </Panel>
        <Panel title={t('repeatRate')}>
          <p className="text-2xl font-bold text-violet-300">{percent(data.repeatMembers, data.members)}</p>
          <p>{t('repeatNote', { members: numberText(data.members), repeats: numberText(data.repeatMembers) })}</p>
        </Panel>
        <Panel title={t('retention')}>
          <p className="text-2xl font-bold text-cyan-300">{percent(data.returnedSignups, data.signups)}</p>
          <p>{t('conversion', { signups: numberText(data.signups), returns: numberText(data.returnedSignups) })}</p>
          <p className="text-xs leading-5 text-slate-400">{t('retentionNote')}</p>
        </Panel>
      </div>
    </>
  );
}

export function ContentCharts({ data }: { data: ContentUsage }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'adminUsage' });
  const { catalog } = useObservatoryCatalog();
  const sites = new Map(catalog.map(site => [site.id, site.name]));
  const category = (value: string) => t(`code.${value}`, { defaultValue: value });
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={t('featureRank')}>
          <Bars rows={data.features.map(row => ({ ...row, label: category(row.label) }))} />
        </Panel>
        <Panel title={t('siteRank')}>
          <Bars rows={data.observatories.flatMap(({ label, count }) => {
            const name = sites.get(label);
            return name ? [{ label: name, count }] : [];
          })} />
        </Panel>
      </div>
      <Panel title={t('postRank')}>
        <AdminTable data={data.posts} keyExtractor={row => row.postId} emptyMessage={t('empty')} columns={[
          { key: 'title', header: t('post'), className: 'text-left whitespace-normal min-w-48 break-all', render: item =>
            <Link className="text-violet-200 hover:text-white hover:underline" to={`/posts/${item.postId}`}>{item.title}</Link> },
          { key: 'category', header: t('category'), render: item => category(item.category) },
          { key: 'count', header: t('views'), render: item => numberText(item.count) },
        ]} />
      </Panel>
    </>
  );
}
