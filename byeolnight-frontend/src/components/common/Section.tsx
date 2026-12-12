import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface SectionProps {
  title: string;
  more?: { to: string; label: string };
  children: ReactNode;
}

export default function Section({ title, more, children }: SectionProps) {
  return (
    <section className="min-w-0 rounded-2xl border border-white/10 bg-[#10182b] p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 sm:mb-4">
        <h2 className="text-lg font-bold tracking-tight text-slate-50 sm:text-xl">{title}</h2>
        {more && (
          <Link to={more.to} className="inline-flex min-h-10 items-center gap-1 rounded text-sm text-indigo-200 hover:text-white focus-visible:outline-indigo-300">
            {more.label} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
