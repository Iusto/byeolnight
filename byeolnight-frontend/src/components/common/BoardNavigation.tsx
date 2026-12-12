import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BOARD_CONFIGS, getCategoryLabel } from '../../constants/categories';

export default function BoardNavigation() {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const title = t('home.redesign.allBoards');

  return (
    <nav aria-label={title} className="rounded-xl border border-white/10 bg-[#11192b] px-3 lg:flex lg:items-center lg:gap-3 lg:px-4">
      <button
        type="button"
        aria-controls="home-board-links"
        aria-expanded={expanded}
        onClick={() => setExpanded(open => !open)}
        className="flex min-h-11 w-full items-center justify-between gap-3 border-0 bg-transparent px-1 py-2 text-sm font-semibold text-slate-100 focus-visible:ring-2 focus-visible:ring-violet-300 lg:hidden"
      >
        {title}
        <span aria-hidden="true" className={`mr-1 size-2 border-b-2 border-r-2 border-violet-300 ${expanded ? 'rotate-[225deg]' : 'rotate-45'}`} />
      </button>
      <Link
        to="/posts"
        className="hidden shrink-0 rounded px-1 text-sm font-semibold text-violet-200 hover:text-white focus-visible:ring-2 focus-visible:ring-violet-300 lg:inline-flex"
      >
        {title}
      </Link>
      <ul
        id="home-board-links"
        className={`${expanded ? 'grid' : 'hidden'} grid-cols-2 gap-x-1 border-t border-white/10 py-1 sm:grid-cols-4 lg:flex lg:flex-1 lg:flex-wrap lg:items-center lg:justify-between lg:border-l lg:border-t-0 lg:py-0 lg:pl-3`}
      >
        {BOARD_CONFIGS.map(board => (
          <li key={board.key}>
            <Link
              to={board.path || `/posts?category=${board.key}&sort=recent#posts-section`}
              className="flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white focus-visible:ring-2 focus-visible:ring-violet-300"
            >
              {board.key === 'SUGGESTIONS' ? t('home.suggestions') : getCategoryLabel(board.key, t)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
