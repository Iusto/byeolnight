import { useQuery } from '@tanstack/react-query';
import bundledCatalog from '../data/observatories.json';
import { isVisitNote, type Observatory } from '../types/observatory';
import { loadObservatoryCatalog, readSavedCatalog } from '../utils/observatoryCatalog';

const records: (Omit<Observatory, 'visitNotes'> & { visitNotes?: string[] })[] = bundledCatalog;
const bundled: Observatory[] = records.map(site => ({ ...site, visitNotes: site.visitNotes?.filter(isVisitNote) }));

export function useObservatoryCatalog() {
  const { data, isPending, isError, fetchStatus } = useQuery({
    queryKey: ['public', 'observatories'],
    queryFn: ({ signal }) => loadObservatoryCatalog(signal),
    initialData: readSavedCatalog,
    initialDataUpdatedAt: 0,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  return {
    catalog: data ?? bundled,
    loading: isPending && fetchStatus === 'fetching',
    fallback: isError || fetchStatus === 'paused' ? (data ? 'savedCatalog' : 'bundledCatalog') : null,
  };
}
