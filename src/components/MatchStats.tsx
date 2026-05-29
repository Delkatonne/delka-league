import React from 'react';
import { Team, MatchStats as IStats, GoalEvent } from '../types';
import { Trophy, ArrowRight, ShieldAlert, Award, Footprints } from 'lucide-react';

interface MatchStatsProps {
  homeTeam: Team;
  awayTeam: Team;
  homeScore: number;
  awayScore: number;
  stats: IStats;
  goals: GoalEvent[];
  onContinue: () => void;
}

export default function MatchStats({
  homeTeam,
  awayTeam,
  homeScore,
  awayScore,
  stats,
  goals,
  onContinue
}: MatchStatsProps) {
  
  const isWinnerHome = homeScore > awayScore;
  const isDraw = homeScore === awayScore;

  return (
    <div className="w-full max-w-2xl mx-auto bg-[#0b101d] border border-white/10 text-white rounded-2xl p-6 shadow-2xl overflow-hidden">
      
      {/* Title */}
      <div className="text-center mb-6">
        <span className="text-xs bg-blue-950/60 text-blue-400 font-bold tracking-wider px-3.5 py-1.5 rounded-full border border-blue-800/40 font-mono uppercase">
          COMPTE-RENDU DU MATCH
        </span>
        <h2 className="text-xl font-bold mt-3 text-zinc-100 flex justify-center items-center gap-2 uppercase italic">
          {isDraw ? "MATCH NUL !" : isWinnerHome ? "VICTOIRE À DOMICILE !" : "DÉFAITE CUISANTE !"}
        </h2>
      </div>

      {/* Match Result Scores Hero Display */}
      <div className="flex justify-around items-center bg-zinc-900/60 border border-white/5 p-6 rounded-2xl mb-6 shadow-inner">
        <div className="text-center w-5/12">
          <span className="text-5xl filter drop-shadow">{homeTeam.emoji}</span>
          <p className="font-bold text-sm mt-2 truncate text-zinc-100">{homeTeam.name}</p>
          <span className="text-[10px] text-zinc-500 font-semibold uppercase">{homeTeam.shortName} (VOUS)</span>
        </div>

        <div className="text-center">
          <p className="font-mono text-5xl font-black tracking-normal text-blue-400">{homeScore} - {awayScore}</p>
          <span className="text-[10px] font-bold bg-slate-800 text-zinc-300 px-2 py-0.5 rounded mt-2 inline-block border border-white/5 font-mono">FIN DU MATCH</span>
        </div>

        <div className="text-center w-5/12">
          <span className="text-5xl filter drop-shadow">{awayTeam.emoji}</span>
          <p className="font-bold text-sm mt-2 truncate text-zinc-100">{awayTeam.name}</p>
          <span className="text-[10px] text-zinc-500 font-semibold uppercase">{awayTeam.shortName}</span>
        </div>
      </div>

      {/* Scorers info board */}
      <div className="bg-slate-900/55 border border-white/5 rounded-xl p-4 mb-6">
        <h4 className="text-xs font-bold tracking-wider text-slate-350 mb-3 flex items-center gap-1.5 uppercase italic">
          <Footprints size={14} className="text-blue-400" /> BUTEURS DE LA RENCONTRE
        </h4>
        
        {goals.length === 0 ? (
          <p className="text-xs text-zinc-500 italic py-2 text-center">Aucun but inscrit lors de cette confrontation tactique.</p>
        ) : (
          <div className="space-y-2 max-h-32 overflow-y-auto">
            {goals.map((g, idx) => {
              const team = g.teamId === homeTeam.id ? homeTeam : awayTeam;
              return (
                <div key={idx} className="flex justify-between text-xs py-1.5 border-b border-white/5 font-sans">
                  <span className="font-semibold text-zinc-350">
                    ⚽ {g.scorer} ({team.shortName})
                  </span>
                  <span className="font-mono text-cyan-400 font-bold">[{g.minute}']</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Team Statistics list bars */}
      <div className="space-y-4 mb-6">
        <h4 className="text-xs font-bold tracking-wider text-slate-350 border-b border-white/5 pb-2 uppercase italic font-mono">STATISTIQUES COMPLÈTES</h4>

        {/* Possession */}
        <div>
          <div className="flex justify-between text-xs text-zinc-400 mb-1">
            <span>{homeTeam.shortName} : {stats.possessionA}%</span>
            <span className="font-semibold text-zinc-200">Possession de balle</span>
            <span>{awayTeam.shortName} : {stats.possessionB}%</span>
          </div>
          <div className="w-full bg-zinc-800/80 h-2.5 rounded-full overflow-hidden flex">
            <div style={{ width: `${stats.possessionA}%` }} className="bg-blue-500" />
            <div style={{ width: `${stats.possessionB}%` }} className="bg-[#2a3044]" />
          </div>
        </div>

        {/* Shots */}
        <div>
          <div className="flex justify-between text-xs text-zinc-400 mb-1">
            <span>{stats.shotsA} tirs</span>
            <span className="font-semibold text-zinc-200 font-sans">Tirs au but</span>
            <span>{stats.shotsB} tirs</span>
          </div>
          <div className="w-full bg-zinc-800/80 h-2.5 rounded-full overflow-hidden flex">
            <div style={{ width: `${(stats.shotsA / (stats.shotsA + stats.shotsB || 1)) * 100}%` }} className="bg-cyan-500" />
            <div style={{ width: `${(stats.shotsB / (stats.shotsA + stats.shotsB || 1)) * 105}%` }} className="bg-[#2a3044]" />
          </div>
        </div>

        {/* Passes */}
        <div>
          <div className="flex justify-between text-xs text-zinc-400 mb-1">
            <span>{stats.passesA} passes</span>
            <span className="font-semibold text-zinc-200">Passes complétées</span>
            <span>{stats.passesB} passes</span>
          </div>
          <div className="w-full bg-zinc-800/80 h-2.5 rounded-full overflow-hidden flex">
            <div style={{ width: `${(stats.passesA / (stats.passesA + stats.passesB || 1)) * 100}%` }} className="bg-blue-500" />
            <div style={{ width: `${(stats.passesB / (stats.passesA + stats.passesB || 1)) * 100}%` }} className="bg-[#2a3044]" />
          </div>
        </div>
      </div>

      {/* Continue button */}
      <button
        onClick={onContinue}
        className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-extrabold text-xs rounded-xl tracking-wider transition-all hover:scale-[1.01] flex items-center justify-center gap-2 cursor-pointer uppercase italic font-mono shadow-md shadow-blue-500/15"
      >
        CONTINUER L'AVENTURE <ArrowRight size={16} />
      </button>

    </div>
  );
}
