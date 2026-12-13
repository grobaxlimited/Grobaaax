import React, { useState, useMemo } from 'react';
import {
  StaticInstitution,
  NIGERIAN_INSTITUTIONS,
  searchNigerianInstitutions,
} from '../../../data/nigerianInstitutions';
import { prefetchSchoolBlogHomepage } from '../../../lib/schoolBlogService';
import {
  Building2,
  Search,
  Globe,
  ArrowLeft,
  GraduationCap,
  Sparkles,
  Crown,
  ChevronRight,
  MapPin,
  Newspaper,
  X,
} from 'lucide-react';

interface ConnectOtherSchoolsViewProps {
  onSelectInstitution: (institution: StaticInstitution) => void;
  onOpenSchoolBlog?: (institution: StaticInstitution) => void;
  onBackToHomeSchool: () => void;
  homeInstitutionName: string;
  currentViewingInstitutionName?: string;
}

export const ConnectOtherSchoolsView: React.FC<ConnectOtherSchoolsViewProps> = ({
  onSelectInstitution,
  onOpenSchoolBlog,
  onBackToHomeSchool,
  homeInstitutionName,
  currentViewingInstitutionName,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    'All' | 'University' | 'Polytechnic' | 'College of Education'
  >('All');

  // Filter institutions using the fast search utility
  const filteredInstitutions = useMemo(() => {
    return searchNigerianInstitutions(searchQuery, selectedCategory);
  }, [searchQuery, selectedCategory]);

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* 1. Header Card */}
      <div className="gbx-card p-3.5 sm:p-5 space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <button
            id="back-to-home-school-btn"
            type="button"
            onClick={onBackToHomeSchool}
            className="gbx-btn-secondary self-start text-[11px] sm:text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[230px] sm:max-w-none">Back to {homeInstitutionName}</span>
          </button>

          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>VIP &amp; Pro Campus Network</span>
          </span>
        </div>

        <div className="space-y-1">
          <h2 className="text-base sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
            <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 shrink-0" />
            <span>Connect with Other Campuses</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            Search and select any institution across Nigeria to explore its faculties, departments, and connect with fellow scholars on WhatsApp.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="search-nigerian-institutions-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search 250+ institutions (UNILAG, UI, OAU, FUTA...)"
            className="w-full pl-9 pr-9 py-2 sm:py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition-all placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category Filters */}
        <div className="gbx-tab-rail">
          {[
            { id: 'All', label: 'All (250+)' },
            { id: 'University', label: 'Universities' },
            { id: 'Polytechnic', label: 'Polytechnics' },
            { id: 'College of Education', label: 'Colleges of Ed.' },
          ].map((cat) => (
            <button
              key={cat.id}
              id={`filter-cat-${cat.id.toLowerCase().replace(/\s+/g, '-')}`}
              type="button"
              onClick={() => setSelectedCategory(cat.id as any)}
              className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Results Header */}
      <div className="flex items-center justify-between gap-2 px-1 text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 flex-wrap">
        <span>Showing {filteredInstitutions.length} institutions</span>
        {currentViewingInstitutionName && (
          <span className="text-amber-600 dark:text-amber-400 truncate max-w-full">
            Viewing: {currentViewingInstitutionName}
          </span>
        )}
      </div>

      {/* 3. Institutions Grid */}
      {filteredInstitutions.length === 0 ? (
        <div className="gbx-card p-6 sm:p-8 text-center space-y-2.5">
          <Building2 className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">
            No institution found matching &ldquo;{searchQuery}&rdquo;
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
            Try searching with a shorter keyword or switch the category filter above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {filteredInstitutions.map((inst) => {
            const isCurrentlyViewed =
              currentViewingInstitutionName &&
              currentViewingInstitutionName.toLowerCase() === inst.name.toLowerCase();
            const isHome =
              homeInstitutionName &&
              homeInstitutionName.toLowerCase() === inst.name.toLowerCase();

            return (
              <div
                key={inst.id}
                id={`inst-card-${inst.id}`}
                onClick={() => onSelectInstitution(inst)}
                className={`group p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between space-y-2.5 ${
                  isCurrentlyViewed
                    ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-400 dark:border-amber-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-500/40 hover:shadow-md'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="text-lg sm:text-xl w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        {inst.logo || '🏛️'}
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 truncate">
                        {inst.shortName}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isHome && (
                        <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/25">
                          Home
                        </span>
                      )}
                      {isCurrentlyViewed && (
                        <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                          Viewing
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2">
                      {inst.name}
                    </h3>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1 flex-wrap">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{[inst.state, inst.type, inst.category].filter(Boolean).join(' · ')}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <span className="flex items-center gap-1">
                    <span>Explore</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                  {onOpenSchoolBlog && (
                    <button
                      type="button"
                      onMouseEnter={() =>
                        prefetchSchoolBlogHomepage({
                          institutionKey: inst.name,
                          institutionCategory: inst.category,
                        })
                      }
                      onTouchStart={() =>
                        prefetchSchoolBlogHomepage({
                          institutionKey: inst.name,
                          institutionCategory: inst.category,
                        })
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenSchoolBlog(inst);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Newspaper className="w-3 h-3" />
                      <span>Blog</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
