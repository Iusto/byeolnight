import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { HomeObservation } from '../../hooks/useHomeObservation';
import type { Post } from '../../types/post';
import { extractFirstImage } from '../../utils/formatters';
import StarfieldBackground from '../common/StarfieldBackground';

interface HeroSectionProps {
  photo?: Post;
  observation: HomeObservation;
}

export default function HeroSection({ photo, observation }: HeroSectionProps) {
  const { t } = useTranslation();
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const photoUrl = photo && extractFirstImage(photo.content);
  const showPhoto = Boolean(photo && photoUrl && photoUrl !== failedImage);
  const { location, weather } = observation;
  const data = weather.data;
  const region = location.messageKey ? t('home.redesign.seoulBasis') : data?.location;
  const available = data && !weather.isError && data.dataStatus !== 'UNAVAILABLE' && data.observationScore != null;
  let summary = t('home.redesign.observationUnavailable');
  if (location.isLoading || weather.isLoading) {
    summary = t('home.redesign.observationLoading');
  } else if (available) {
    summary = t(`weather.observation_quality.${data.observationQuality}`, { defaultValue: `${data.observationScore}/100` });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#111a2d] text-white">
      <Link
        to={showPhoto ? `/posts/${photo.id}` : '/posts?category=IMAGE&sort=recent#posts-section'}
        className="group relative isolate flex min-h-[200px] items-end overflow-hidden bg-gradient-to-br from-[#302652] via-[#191d3c] to-[#0a1227] text-white hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-violet-300 sm:min-h-[290px] lg:min-h-[322px]"
      >
        {showPhoto ? (
          <img
            src={photoUrl}
            alt=""
            loading="eager"
            onError={() => setFailedImage(photoUrl)}
            className="absolute inset-0 -z-20 h-full w-full object-cover"
          />
        ) : (
          <StarfieldBackground density={55} className="-z-20 motion-reduce:[&_*]:animate-none" />
        )}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#050817]/95 via-[#080c19]/30 to-transparent" />
        <div className="flex w-full min-w-0 items-end justify-between gap-4 p-5 sm:p-8 lg:p-10">
          <div className="min-w-0">
            {showPhoto && <p className="mb-2 text-xs font-semibold text-violet-200">{t('home.star_gallery')}</p>}
            <h1 className="line-clamp-2 break-words text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              {showPhoto ? photo.title : t('home.bigtitle')}
            </h1>
            <p className="mt-2 truncate text-sm text-slate-200 sm:text-base">
              {showPhoto ? photo.writer : t('home.redesign.browsePhotos')}
            </p>
          </div>
          <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/50 bg-slate-950/40 text-lg text-white transition-colors group-hover:bg-white/20 sm:h-11 sm:w-11">↗</span>
        </div>
      </Link>

      <a
        href="#today-space-details"
        className="flex min-h-14 items-center justify-between gap-3 border-t border-white/10 px-4 py-3 text-slate-100 hover:bg-white/5 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-300 sm:px-8 lg:px-10"
      >
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 text-xs sm:text-sm">
          <span className="font-semibold text-white">{t('weather.star_observation')}</span>
          {region && <span className="break-words text-slate-300">{region}</span>}
          <span className="font-semibold text-cyan-200">{summary}</span>
          {available && data.dataStatus === 'STALE' && <span className="text-amber-200">{t('weather.stale_badge')}</span>}
        </div>
        <span className="shrink-0 text-xs font-medium text-slate-200 sm:text-sm">{t('home.redesign.observationDetails')} <span aria-hidden="true">↓</span></span>
      </a>
    </section>
  );
}
