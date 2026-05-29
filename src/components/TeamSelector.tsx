import React, { useState } from 'react';
import { Team } from '../types';
import { TEAMS } from '../data/teams';
import { Shield, Search, Star, Zap, User } from 'lucide-react';

interface TeamSelectorProps {
  onSelectTeam: (team: Team) => void;
  selectedTeamId?: string;
}

export default function TeamSelector({ onSelectTeam, selectedTeamId }: TeamSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');

  // Filter 30 teams on demand
  const filteredTeams = TEAMS.filter(t => {
    const matchesSearch = t.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          t.shortName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRating = ratingFilter === 'all' || Math.floor(t.rating) === ratingFilter;
    return matchesSearch && matchesRating;
  });

  return (
    <div className="w-full">
      {/* Filters header bar */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-center mb-6 bg-zinc-900/60 p-4 rounded-xl border border-zinc-800">
        
        {/* Search input */}
        <div className="relative w-full md:w-72">
          <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            placeholder="Rechercher une équipe (ex: PSG, Real)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-zinc-900 text-white placeholder-zinc-500 rounded-lg border border-zinc-800 text-xs focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        {/* Stars Filters */}
        <div className="flex gap-2 items-center text-xs">
          <span className="text-zinc-400">Filtrer par niveau :</span>
          <button
            onClick={() => setRatingFilter('all')}
            className={`px-3 py-1.5 rounded-lg transition-colors font-semibold ${
              ratingFilter === 'all' ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-500/10' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
            }`}
          >
            Tous
          </button>
          {[5, 4, 3].map(stars => (
            <button
              key={stars}
              onClick={() => setRatingFilter(stars)}
              className={`px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1 font-semibold ${
                ratingFilter === stars ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-500/10' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
              }`}
            >
              <Star size={12} fill={ratingFilter === stars ? '#fff' : 'none'} /> {stars}★
            </button>
          ))}
        </div>

      </div>

      {/* Grid count stats */}
      <p className="text-[11px] text-zinc-500 mb-3 font-mono">
        {filteredTeams.length} équipes trouvées sur 30 disponibles
      </p>

      {/* Teams Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[450px] overflow-y-auto pr-1">
        {filteredTeams.length === 0 ? (
          <div className="col-span-full py-12 text-center text-zinc-600">
            Aucun club ou sélection nationale ne correspond à votre recherche.
          </div>
        ) : (
          filteredTeams.map(team => {
            const isSelected = selectedTeamId === team.id;
            
            return (
              <button
                key={team.id}
                onClick={() => onSelectTeam(team)}
                style={{
                  borderLeftColor: team.primaryColor,
                  borderLeftWidth: isSelected ? '8px' : '4px'
                }}
                className={`text-left p-4 rounded-xl border bg-zinc-900 border-zinc-800/80 hover:border-zinc-750 transition-all cursor-pointer relative group flex flex-col justify-between h-44 hover:shadow-lg ${
                  isSelected ? 'ring-2 ring-blue-500/80 scale-[1.01] bg-gradient-to-b from-[#0e1628] to-[#070b13]' : ''
                }`}
              >
                
                {/* Team header (Name, Rating) */}
                <div className="w-full flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <span className="text-3xl filter drop-shadow">{team.emoji}</span>
                    <div>
                      <h3 className="font-bold text-sm text-white group-hover:text-blue-400 transition-colors leading-tight font-sans">
                        {team.name}
                      </h3>
                      <p className="text-[10px] text-zinc-500 tracking-wider font-mono">{team.shortName}</p>
                    </div>
                  </div>

                  {/* Star Rating Badge */}
                  <div className="flex gap-0.5 items-center text-yellow-400 bg-yellow-950/20 px-1.5 py-0.5 rounded border border-yellow-900/40 text-[10px]">
                    <Star size={8} fill="currentColor" />
                    <span>{team.rating}</span>
                  </div>
                </div>

                {/* Tactical stats row */}
                <div className="grid grid-cols-3 gap-2 py-2 mt-2 w-full text-center border-y border-zinc-800/80">
                  <div className="bg-zinc-950/50 p-1 rounded">
                    <p className="text-[9px] text-zinc-500 leading-none">ATT</p>
                    <p className="font-bold font-mono text-xs text-red-400">{team.attack}</p>
                  </div>
                  <div className="bg-zinc-950/50 p-1 rounded">
                    <p className="text-[9px] text-zinc-500 leading-none">MIL</p>
                    <p className="font-bold font-mono text-xs text-yellow-400">{team.midfield}</p>
                  </div>
                  <div className="bg-zinc-950/50 p-1 rounded">
                    <p className="text-[9px] text-zinc-500 leading-none">DEF</p>
                    <p className="font-bold font-mono text-xs text-blue-400">{team.defense}</p>
                  </div>
                </div>

                {/* Key players line */}
                <div className="mt-2.5 w-full">
                  <p className="text-[9px] text-zinc-500 flex items-center gap-1">
                    <User size={10} className="text-blue-400" />
                    <span className="truncate">Vedettes: {team.keyPlayers.slice(0, 2).join(', ')}...</span>
                  </p>
                </div>

                {/* Active Indicator check icon */}
                {isSelected && (
                  <span className="absolute bottom-2 right-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-[9px] font-black px-2.5 py-0.5 rounded uppercase tracking-wider">
                    Actif
                  </span>
                )}

              </button>
            );
          })
        )}
      </div>

    </div>
  );
}
