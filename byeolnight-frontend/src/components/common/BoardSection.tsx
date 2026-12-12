import { Link } from 'react-router-dom';
import type { Post } from '../../types/post';
import PostCard from './PostCard';

interface BoardSectionProps {
  title: string;
  to: string;
  posts: Post[];
  description?: string;
  emptyMessage: string;
}

export default function BoardSection({ title, to, posts, description, emptyMessage }: BoardSectionProps) {
  return (
    <section className="border-t border-white/10 py-4 last:pb-0">
      <h3>
        <Link to={to} className="group inline-flex min-h-10 items-center gap-2 rounded font-semibold text-indigo-200 hover:text-white focus-visible:outline-indigo-300">
          {title} <span aria-hidden="true">→</span>
        </Link>
      </h3>
      {description && <p className="mb-1 text-xs leading-relaxed text-slate-400">{description}</p>}
      {posts.length > 0 ? (
        <ul className="divide-y divide-white/5">
          {posts.map(post => <li key={post.id}><PostCard post={post} showDate /></li>)}
        </ul>
      ) : <p className="py-2 text-sm text-slate-400">{emptyMessage}</p>}
    </section>
  );
}
