import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { UserIconDisplay } from '../user';
import type { Post } from '../../types/post';

export default function PostCard({ post, showDate = false }: { post: Post; showDate?: boolean }) {
  const { t, i18n } = useTranslation();
  const date = post.createdAt ?? post.updatedAt;
  return (
    <Link to={`/posts/${post.id}`} className="group block rounded py-3 focus-visible:outline-indigo-300">
      <span className="line-clamp-2 break-words text-sm font-semibold leading-relaxed text-slate-100 group-hover:text-indigo-200 sm:text-base">{post.title}</span>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <UserIconDisplay iconName={post.writerIcon} size="xsmall" />
          <span className="truncate">{post.writer}</span>
        </span>
        {showDate && date && <time dateTime={date}>{new Date(date).toLocaleDateString(i18n.language)}</time>}
        <span>{t('post.comment')} {post.commentCount ?? 0}</span>
        <span>{t('post.like')} {post.likeCount}</span>
        <span>{t('home.redesign.viewCount')} {post.viewCount}</span>
      </div>
    </Link>
  );
}
