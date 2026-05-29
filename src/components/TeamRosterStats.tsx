import React, { useState } from 'react';
import { Team, Player } from '../types';
import { generatePlayersForTeam } from '../utils/playerGenerator';
import { User, Activity, Flame, ShieldAlert, Award, Compass } from 'lucide-react';

interface TeamRosterStatsProps {
  team: Team;
}

export default function TeamRosterStats({ team }: TeamRosterStatsProps) {
  // Generate the 6 players of the team
  const players = generatePlayersForTeam(team, true, 900, 550);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(players[5].id); // FWD selected by default

  const selectedPlayer = players.find(p => p.id === selectedPlayerId) || players[5];

  // Helper colors for roles
  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'GK': return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      case 'DEF': return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
      case 'MID': return 'bg-purple-500/10 text-purple-400 border-purple-500/30';
      case 'FWD': return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
      default: return 'bg-zinc-500/10 text-zinc-400 border-zinc-500/30';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'GK': return 'Gardien de But';
      case 'DEF': return 'Défenseur';
      case 'MID': return 'Milieu de Terrain';
      case 'FWD': return 'Attaquant Star';
      default: return 'Joueur';
    }
  };

  const renderPESConditionArrow = (cond: 'excellent' | 'good' | 'normal' | 'poor' | 'terrible') => {
    switch (cond) {
      case 'excellent':
        return (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-rose-500/20 text-rose-500 font-black text-xs select-none shadow-[0_0_10px_rgba(244,63,94,0.3)] border border-rose-500/30" title="Forme Peak (↑) +12% de stats">
            ↑
          </span>
        );
      case 'good':
        return (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-500/20 text-amber-500 font-black text-xs select-none border border-amber-500/30" title="Bonne Forme (↗) +6% de stats">
            ↗
          </span>
        );
      case 'normal':
        return (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 font-black text-xs select-none border border-emerald-500/20" title="Forme Normale (→) Stats de base">
            →
          </span>
        );
      case 'poor':
        return (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-sky-500/20 text-sky-500 font-black text-xs select-none border border-sky-500/20" title="Forme Basse (↘) -8% de stats">
            ↘
          </span>
        );
      case 'terrible':
        return (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-purple-500/20 text-purple-500 font-black text-xs select-none animate-pulse border border-purple-500/30" title="Forme Catastrophique (↓) -18% de stats">
            ↓
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="bg-[#0b101dd5] border border-cyan-500/10 rounded-2xl p-5 shadow-2xl backdrop-blur-sm relative overflow-hidden">
      {/* PES grid neon light */}
      <div className="absolute top-0 left-0 w-24 h-1 bg-cyan-500/50" />
      <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
        <h3 className="text-xs font-black tracking-wider text-zinc-200 flex items-center gap-2 uppercase font-mono italic">
          <Award size={16} className="text-cyan-400" />
          Membres de l'équipe et Forme PES {team.emoji} {team.name}
        </h3>
        <p className="text-[10px] text-cyan-500 font-mono uppercase font-bold tracking-widest bg-cyan-950/40 border border-cyan-500/20 px-2.5 py-1 rounded">PES 2016 ENGINE</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Players List Grid (Left) */}
        <div className="md:col-span-7 space-y-2">
          <p className="text-[10px] text-zinc-400 font-bold uppercase font-mono tracking-wider mb-2">Sélectionnez un joueur pour voir ses stats modifiées :</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {players.map(player => {
              const isSelected = player.id === selectedPlayerId;
              const overallRating = Math.round((player.vitesse + player.tir + player.passe + player.precision + player.defense + player.endurance) / 6);
              return (
                <button
                  key={player.id}
                  onClick={() => setSelectedPlayerId(player.id)}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                    isSelected 
                      ? 'bg-cyan-600/15 border-cyan-500 shadow-[0_0_12px_rgba(6,182,212,0.15)] ring-1 ring-cyan-500/40' 
                      : 'bg-zinc-950/40 border-white/5 hover:border-white/10 hover:bg-zinc-900/40'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-zinc-900 border border-white/10 flex items-center justify-center font-bold text-[10px] text-zinc-300 shrink-0 font-mono">
                      {player.number}
                    </span>
                    <div className="min-w-0">
                      <p className={`font-extrabold text-xs truncate ${isSelected ? 'text-white' : 'text-zinc-300'}`}>{player.name}</p>
                      <span className={`text-[9px] px-1.5 py-0.2 border rounded inline-block mt-0.5 ${getRoleBadgeColor(player.role)}`}>
                        {player.role}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 shrink-0 font-mono">
                    {renderPESConditionArrow(player.condition)}
                    <div className="text-right">
                      <span className="text-[9px] text-zinc-500 font-mono block leading-none">GEN</span>
                      <span className="font-mono font-black text-xs text-cyan-400">{overallRating}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Player Stat Cards (Right) */}
        <div className="md:col-span-15 lg:col-span-5 bg-zinc-950/50 rounded-xl border border-white/5 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-extrabold text-sm text-yellow-400">{selectedPlayer.name}</h4>
                  {renderPESConditionArrow(selectedPlayer.condition)}
                </div>
                <p className="text-[10px] text-zinc-500 font-mono">{getRoleLabel(selectedPlayer.role)} (N°{selectedPlayer.number})</p>
              </div>
              <div style={{ backgroundColor: team.primaryColor, color: team.textColor }} className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center font-black font-mono text-xs shadow">
                {selectedPlayer.number}
              </div>
            </div>

            {/* Stat attribute progress bars */}
            <div className="space-y-2.5">
              {[
                { label: '🏃 Vitesse', value: selectedPlayer.vitesse, color: 'bg-indigo-500 shadow-indigo-500/25' },
                { label: '⚽ Tir', value: selectedPlayer.tir, color: 'bg-rose-500 shadow-rose-500/25' },
                { label: '🎯 Passe', value: selectedPlayer.passe, color: 'bg-teal-500 shadow-teal-500/25' },
                { label: '📐 Précision', value: selectedPlayer.precision, color: 'bg-amber-500 shadow-amber-500/25' },
                { label: '🛡️ Défense', value: selectedPlayer.defense, color: 'bg-blue-500 shadow-blue-500/25' },
                { label: '⚡ Endurance', value: selectedPlayer.endurance, color: 'bg-emerald-500 shadow-emerald-500/25' }
              ].map(stat => (
                <div key={stat.label}>
                  <div className="flex justify-between text-[10px] text-zinc-400 font-semibold mb-0.5">
                    <span>{stat.label}</span>
                    <span className="font-mono font-bold text-white">{stat.value}</span>
                  </div>
                  <div className="w-full bg-zinc-900 border border-white/5 h-2 rounded-full overflow-hidden">
                    <div 
                      style={{ width: `${stat.value}%` }} 
                      className={`h-full rounded-full transition-all duration-500 shadow-[0_0_8px] ${stat.color}`} 
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/5 flex items-center gap-1.5 text-[9px] text-zinc-500 font-mono">
            <Compass size={10} className="text-cyan-400" />
            <span>Les attributs déterminent la vitesse de course, la puissance de frappe et la précision en simulation !</span>
          </div>
        </div>
      </div>
    </div>
  );
}
