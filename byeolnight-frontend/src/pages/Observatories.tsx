import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import ObservatoryMap from '../components/ui/ObservatoryMap';
import { useObservatoryCatalog } from '../hooks/useObservatoryCatalog';
import { useObservatoryUsage } from '../hooks/useSiteUsage';
import { useWeatherObservation } from '../hooks/useWeatherData';
import type { Observatory } from '../types/observatory';

function SiteWeather({ site }: { site: Observatory }) {
  const { t } = useTranslation();
  const { data, isLoading, isError, isFetching, refetch } = useWeatherObservation(site.latitude, site.longitude);
  const available = data && data.dataStatus !== 'UNAVAILABLE';
  const stale = available && (data.dataStatus === 'STALE' || isError);
  return (
    <section aria-live="polite" className="mt-4 border-t border-white/10 pt-3">
      <h3 className="mb-1 text-sm font-semibold text-cyan-200">{t('observatories.weather')}</h3>
      {isLoading ? (
        <p className="text-sm text-slate-300">{t('weather.loading_weather_data')}</p>
      ) : available ? (
        <>
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {data.observationScore != null && <div><dt className="text-slate-300">{t('weather.observation_score')}</dt><dd className="font-semibold">{data.observationScore}/100</dd></div>}
            {data.cloudCover != null && <div><dt className="text-slate-300">{t('weather.cloud_cover')}</dt><dd className="font-semibold">{data.cloudCover}%</dd></div>}
          </dl>
          {(stale || data.lastSuccessfulAt) && <p className="mt-1 text-xs text-slate-300">{stale ? t('weather.stale_badge') : t('weather.updated')} {data.lastSuccessfulAt}</p>}
        </>
      ) : (
        <div className="text-sm text-slate-300">
          <p>{t(isError ? 'weather.weather_error' : 'weather.data_unavailable')}</p>
          <button type="button" disabled={isFetching} onClick={() => void refetch()} className="mt-1 text-cyan-200 underline disabled:opacity-50">{t('weather.retry')}</button>
        </div>
      )}
    </section>
  );
}

export default function Observatories() {
  const { t } = useTranslation();
  const { catalog, loading, fallback } = useObservatoryCatalog();
  return (
    <article>
      <header className="mb-5">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t('observatories.title')}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">{t('observatories.intro')}</p>
      </header>
      {fallback && <p role="status" className="mb-3 text-sm text-amber-200">{t(`observatories.${fallback}`)}</p>}
      {loading
        ? <p role="status" className="text-sm text-slate-300">{t('observatories.loadingCatalog')}</p>
        : <ObservatoryDirectory catalog={catalog} />}
    </article>
  );
}

function ObservatoryDirectory({ catalog }: { catalog: Observatory[] }) {
  const { t } = useTranslation();
  const [chosenRegion, setRegion] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const observatories = useMemo(() => [...catalog].sort((a, b) => a.name.localeCompare(b.name, 'ko')), [catalog]);
  const regions = useMemo(() => [...new Set(catalog.map(site => site.region))].sort((a, b) => a.localeCompare(b, 'ko')), [catalog]);
  const region = regions.includes(chosenRegion) ? chosenRegion : '';
  const sites = useMemo(() => region ? observatories.filter(site => site.region === region) : observatories, [observatories, region]);
  const selected = sites.find(site => site.id === selectedId);
  useObservatoryUsage(selected?.id);
  useEffect(() => {
    if (chosenRegion !== region) setRegion(region);
    if (selectedId && !selected) setSelectedId(null);
  }, [chosenRegion, region, selectedId, selected]);
  const select = useCallback((site: Observatory) => {
    setSelectedId(site.id);
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: false }));
  }, []);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <label htmlFor="observatory-region" className="text-sm font-semibold text-slate-200">{t('observatories.region')}</label>
        <select id="observatory-region" value={region} onChange={event => { setRegion(event.target.value); setSelectedId(null); }} className="rounded-lg border border-violet-400/40 bg-slate-900 px-3 py-2 text-sm text-white">
          <option value="">{t('observatories.all')}</option>
          {regions.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
        <span aria-live="polite" className="ml-auto text-sm text-slate-300">{t('observatories.count', { count: sites.length })}</span>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.8fr)_minmax(17rem,1fr)]">
        <ObservatoryMap sites={sites} nationwide={!region} selectedId={selected?.id} onSelect={select} />
        <div className="grid gap-4">
          {selected ? (
            <section className="rounded-2xl border border-violet-400/35 bg-slate-900/80 p-4">
              <p className="text-xs font-medium text-violet-300">{selected.region}</p>
              <h2 ref={heading} tabIndex={-1} className="mt-1 scroll-mt-24 text-xl font-bold">{selected.name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{selected.address}</p>
              {!!selected.visitNotes?.length && (
                <section className="mt-3 rounded-lg bg-violet-400/10 px-3 py-2 text-sm">
                  <h3 className="font-semibold text-violet-200">{t('observatories.beforeVisit')}</h3>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 leading-relaxed text-slate-200">
                    {selected.visitNotes.map(note => <li key={note}>{t(`observatories.visitNotes.${note}`)}</li>)}
                  </ul>
                </section>
              )}
              <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
                <a href={selected.visitUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-violet-700 px-3 py-2 text-white hover:bg-violet-600">{t('observatories.official')}</a>
                <a href={`https://map.kakao.com/link/to/${encodeURIComponent(selected.name)},${selected.latitude},${selected.longitude}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-violet-400/50 px-3 py-2 text-violet-100 hover:bg-violet-400/10">{t('observatories.directions')}</a>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300">
                <span>{t(selected.autoVerified ? 'observatories.autoVerified' : 'observatories.verified')} <time dateTime={selected.verifiedAt}>{selected.verifiedAt}</time></span>
                <a href={selected.coordinateSourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{t('observatories.coordinates')}</a>
              </div>
              <SiteWeather site={selected} />
            </section>
          ) : (
            <p className="rounded-2xl border border-violet-400/25 bg-violet-400/[0.07] p-4 text-sm leading-relaxed text-violet-100">{t('observatories.choose')}</p>
          )}
          <section className="rounded-2xl border border-white/10 bg-slate-900/65">
            <h2 className="px-4 pb-2 pt-4 text-base font-semibold">{t('observatories.list')}</h2>
            <ul className="max-h-80 overflow-y-auto px-2 pb-2">
              {sites.map(site => (
                <li key={site.id}>
                  <button type="button" aria-pressed={selected?.id === site.id} onClick={() => select(site)} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white/5 aria-pressed:bg-violet-500/20">
                    <span>{site.name}</span><span className="shrink-0 text-xs text-slate-300">{site.region}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <Link to="/contact" className="justify-self-start text-sm text-violet-200 underline underline-offset-4">{t('observatories.report')}</Link>
        </div>
      </div>
    </>
  );
}
