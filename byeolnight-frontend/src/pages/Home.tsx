import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ChatSidebar } from '../components/chat';
import { BoardNavigation, BoardSection, PostCard, Section } from '../components/common';
import HeroSection from '../components/home/HeroSection';
import { TodaySpaceCard } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useHomeObservation } from '../hooks/useHomeObservation';
import axios from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { Post } from '../types/post';
import { extractFirstImage } from '../utils/formatters';

const boards = [
  { category: 'NEWS', title: 'home.space_news', description: 'home.news_auto_desc' },
  { category: 'REVIEW', title: 'home.review_board' },
  { category: 'DISCUSSION', title: 'home.discussion_board', description: 'home.discussion_auto_desc' },
  { category: 'FREE', title: 'home.free_board' },
  { category: 'STARLIGHT_CINEMA', title: 'home.star_cinema', description: 'home.cinema_auto_desc' },
];
const feeds = ['HOT', 'IMAGE', 'NOTICE', ...boards.map(board => board.category)];
const boardLink = (category: string) => `/posts?category=${category}&sort=recent#posts-section`;

async function fetchFeed(category: string, signal: AbortSignal): Promise<Post[]> {
  if (category === 'HOT') {
    const { data } = await axios.get<ApiResponse<Post[]>>('/public/posts/hot', { params: { size: 6 }, signal });
    if (!data.success) throw new Error(data.message);
    return data.data;
  }
  const { data } = await axios.get<ApiResponse<{ content: Post[] }>>('/public/posts', {
    params: { category, sort: 'recent', size: category === 'IMAGE' ? 8 : 5 },
    signal,
  });
  if (!data.success) throw new Error(data.message);
  return data.data.content;
}

function GalleryPhoto({ photo }: { photo: Post }) {
  const src = extractFirstImage(photo.content);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <Link to={`/posts/${photo.id}`} className="group block min-w-0 rounded-lg focus-visible:outline-indigo-300">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-gradient-to-br from-slate-800 to-indigo-950">
        {src && src !== failedSrc ? (
          <img src={src} alt="" loading="lazy" onError={() => setFailedSrc(src)} className="h-full w-full object-cover" />
        ) : <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-2xl text-indigo-300">✧</span>}
      </div>
      <p className="mt-2 line-clamp-2 break-words text-sm font-medium text-slate-100 group-hover:text-indigo-200">{photo.title}</p>
    </Link>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const observation = useHomeObservation();
  const queries = useQueries({
    queries: feeds.map(category => ({
      queryKey: ['home', category, isAdmin],
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchFeed(category, signal),
      enabled: !authLoading,
      // 홈으로 돌아오면 새 사진과 최신 공지를 다시 확인한다.
      staleTime: 0,
    })),
  });
  const feed = Object.fromEntries(feeds.map((category, index) => {
    const result = queries[index];
    return [category, {
      posts: (result.data ?? []).filter(post => isAdmin || !post.blinded),
      statusText: result.isError ? t('home.redesign.postsUnavailable') : result.isPending ? t('home.loading') : '',
    }] as const;
  }));
  const photos = feed.IMAGE.posts;
  const featured = photos.find(photo => !photo.blinded && extractFirstImage(photo.content));
  const gallery = photos.length > 1 ? photos.filter(photo => photo.id !== featured?.id) : photos;
  const notice = feed.NOTICE.posts[0];

  return (
    <div className="space-y-4 text-slate-100 sm:space-y-5">
      <HeroSection photo={featured} observation={observation} />
      <BoardNavigation />

      {notice && (
        <div className="flex min-w-0 items-center gap-3 border-b border-white/10 px-1 pb-3 text-sm">
          <Link to={boardLink('NOTICE')} aria-label={t('home.redesign.noticesLink')} className="shrink-0 rounded font-semibold text-indigo-200 hover:text-white">{t('home.notice')}</Link>
          <Link to={`/posts/${notice.id}`} className="min-w-0 truncate rounded text-slate-300 hover:text-white">{notice.title}</Link>
        </div>
      )}

      <div className="grid min-w-0 items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-4 sm:space-y-6">
          <Section title={t('home.redesign.headingPopular')}>
            {feed.HOT.posts.length > 0 ? (
              <ul className="divide-y divide-white/10">
                {feed.HOT.posts.map(post => <li key={post.id}><PostCard post={post} /></li>)}
              </ul>
            ) : <p className="text-sm text-slate-400">{feed.HOT.statusText || t('home.redesign.noPopular')}</p>}
          </Section>
          <Section title={t('home.star_gallery')} more={{ to: boardLink('IMAGE'), label: t('home.redesign.galleryLink') }}>
            {gallery.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {gallery.slice(0, 4).map(photo => <GalleryPhoto key={photo.id} photo={photo} />)}
              </div>
            ) : <p className="text-sm text-slate-400">{feed.IMAGE.statusText || t('home.no_star_photos')}</p>}
          </Section>
        </div>

        <aside className="flex min-w-0 flex-col gap-4 sm:gap-6 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <div className="lg:order-last"><ChatSidebar /></div>
          <TodaySpaceCard observation={observation} latestNews={feed.NEWS.posts[0]} latestCinema={feed.STARLIGHT_CINEMA.posts[0]} />
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <Section title={t('home.redesign.communityBoards')}>
            {boards.map(board => (
              <BoardSection
                key={board.category}
                title={t(board.title)}
                to={boardLink(board.category)}
                posts={feed[board.category].posts.slice(0, 3)}
                description={board.description && t(board.description)}
                emptyMessage={feed[board.category].statusText || t('home.no_posts')}
              />
            ))}
          </Section>
        </div>
      </div>
    </div>
  );
}
