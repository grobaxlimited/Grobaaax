import React, { useState, useMemo, useEffect } from 'react';
import { SchoolDomeSeason } from '../../types';
import { Search } from 'lucide-react';
import { fetchSchoolDomeSeasons } from '../../lib/schoolDomeService';
import { useSWR } from '../../lib/swrCache';

interface SchoolDomeResultsTabProps {
  currentSeason: SchoolDomeSeason | null;
}

const SEASONS_PAGE_SIZE = 5;

export const SchoolDomeResultsTab: React.FC<SchoolDomeResultsTabProps> = () => {
  const { data: seasons = [] } = useSWR<SchoolDomeSeason[]>(
    'school_dome_seasons',
    () => fetchSchoolDomeSeasons()
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(SEASONS_PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(SEASONS_PAGE_SIZE);
  }, [searchQuery]);

  // Only completed seasons
  const completedSeasons = useMemo(() => {
    return seasons
      .filter((s) => s.status === 'ended')
      .sort((a, b) => (b.seasonNumber || 0) - (a.seasonNumber || 0));
  }, [seasons]);

  // Search filter for seasons (e.g. "Season 1", "Season 2", "1", "2")
  const displayedSeasons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return completedSeasons;

    return completedSeasons.filter((s) => {
      const seasonTitle = (s.title || '').toLowerCase();
      const seasonName = `season ${s.seasonNumber}`.toLowerCase();
      const seasonNum = String(s.seasonNumber);
      return seasonTitle.includes(q) || seasonName.includes(q) || seasonNum === q;
    });
  }, [completedSeasons, searchQuery]);

  const paginatedSeasons = useMemo(
    () => displayedSeasons.slice(0, visibleCount),
    [displayedSeasons, visibleCount]
  );

  return (
    <div
      id="school-dome-results-page"
      className="flex-1 overflow-y-auto p-2.5 sm:p-5 bg-slate-50 dark:bg-[#080F1E] w-full"
    >
      <div className="max-w-3xl mx-auto space-y-3 sm:space-y-4">
        {/* Search Bar for Seasons */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="school-dome-search-season-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search season (e.g. Season 1, Season 2)..."
            className="gbx-input pl-9 text-xs sm:text-sm"
          />
        </div>

        {/* Completed Seasons Results List */}
        <div className="space-y-3 sm:space-y-4">
          {paginatedSeasons.length > 0 ? (
            <>
              {paginatedSeasons.map((season) => {
                const seasonLabel = `Season ${season.seasonNumber || 1}`;
                const winners = season.winners || [];

                return (
                  <div
                    key={season.id}
                    id={`season-result-${season.id}`}
                    className="gbx-card p-3.5 sm:p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <h2 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                          {seasonLabel}
                        </h2>
                        <p className="text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wide mt-0.5">
                          Last People Standing
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 text-[11px] font-bold tabular-nums">
                        {winners.length} Winner{winners.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    {/* Winners List */}
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {winners.length > 0 ? (
                        winners.map((winner, idx) => {
                          const name = winner.userName || 'Scholar';
                          const institution = winner.institution || 'Verified Higher Institution';
                          const gpEarned = `${(winner.prizeWon || 0).toLocaleString()} GP`;
                          const avatar = winner.avatar;

                          return (
                            <div
                              key={winner.userId || idx}
                              id={`winner-item-${winner.userId || idx}`}
                              className="py-2.5 flex items-center gap-2.5 sm:gap-3 first:pt-0 last:pb-0"
                            >
                              <div className="shrink-0">
                                {avatar ? (
                                  <img
                                    src={avatar}
                                    alt={name}
                                    loading="lazy"
                                    decoding="async"
                                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 flex items-center justify-center font-bold text-xs sm:text-sm">
                                    {name.charAt(0).toUpperCase()}
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                    {name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {institution}
                                  </p>
                                </div>
                                <span className="self-start sm:self-auto px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/40 text-[11px] font-bold tabular-nums shrink-0">
                                  {gpEarned}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                          No winners recorded for this season.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              {visibleCount < displayedSeasons.length && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + SEASONS_PAGE_SIZE)}
                    className="px-4 py-2 rounded-xl bg-white dark:bg-[#0B1324] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 transition cursor-pointer"
                  >
                    Load More Seasons ({displayedSeasons.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="gbx-card p-6 sm:p-10 text-center text-slate-500 dark:text-slate-400 text-xs sm:text-sm">
              {searchQuery ? (
                <p>No completed seasons found matching &ldquo;{searchQuery}&rdquo;</p>
              ) : (
                <p>No completed season results yet.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
