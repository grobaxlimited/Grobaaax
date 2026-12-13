import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { MOCK_GUS_HISTORY } from '../../data/mockData';
import { X, Trophy, History, Calendar, Users, Award } from 'lucide-react';

interface GusHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GusHistoryModal: React.FC<GusHistoryModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="gbx-modal-backdrop z-50 animate-fadeIn">
      <div className="gbx-modal-panel max-w-lg w-full bg-[#0B1324] border-slate-800 overflow-hidden text-white">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-[#0F2761] border-b border-blue-800/40 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0">
              <History className="w-4 h-4 text-[#F5B71A]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold tracking-tight truncate">GUS Seasons Archive</h3>
              <p className="text-xs text-blue-200 truncate">Historical competition records & past champions</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close archive"
            className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 space-y-3 max-h-[70vh] overflow-y-auto">
          {MOCK_GUS_HISTORY.map(item => (
            <Card key={item.id} className="p-3.5 bg-slate-900/80 border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="cyan" size="sm" icon={<Calendar className="w-3 h-3" />}>
                  {item.date}
                </Badge>
                <Badge variant="emerald" size="sm">
                  Completed
                </Badge>
              </div>

              <div>
                <h4 className="font-bold text-sm text-white">{item.seasonTitle}</h4>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                  <span className="flex items-center gap-1 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-blue-400" /> {item.totalParticipants.toLocaleString()} Participants
                  </span>
                  <span>•</span>
                  <span>{item.totalRounds} Elimination Rounds</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#F5B71A] font-bold gap-2">
                  <span className="flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
                    <Trophy className="w-3.5 h-3.5 text-[#F5B71A]" /> Champion
                  </span>
                  <span className="truncate">{item.winner}</span>
                </div>
                <div className="flex items-center justify-between text-slate-300 gap-2">
                  <span className="text-[11px] text-slate-400 shrink-0">Runner-Up</span>
                  <span className="truncate">{item.runnerUp}</span>
                </div>
                <div className="flex items-center justify-between text-slate-300 gap-2">
                  <span className="text-[11px] text-slate-400 shrink-0">3rd Place</span>
                  <span className="truncate">{item.thirdPlace}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 text-right">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close Archive
          </Button>
        </div>
      </div>
    </div>
  );
};
