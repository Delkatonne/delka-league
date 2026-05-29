import React, { useState } from 'react';
import { Team, MatchStats as IMatchStats, GoalEvent } from './types';
import { TEAMS } from './data/teams';
import TeamSelector from './components/TeamSelector';
import TeamRosterStats from './components/TeamRosterStats';
import PitchCanvas from './components/PitchCanvas';
import MatchStats from './components/MatchStats';
import TournamentDashboard from './components/TournamentDashboard';
import { Trophy, Compass, HelpCircle, Activity, Globe, Volume2, Gamepad2, Play } from 'lucide-react';
import { playWhistle, playCheer, startCrowdAmbient, stopCrowdAmbient } from './utils/audio';

export default function App() {
  // Navigation states: 'menu' | 'match' | 'stats' | 'tournament'
  const [currentView, setCurrentView] = useState<'menu' | 'match' | 'stats' | 'tournament'>('menu');
  
  // Game Configuration state
  const [userTeam, setUserTeam] = useState<Team>(TEAMS[0]); // Default PSG
  const [opponentTeam, setOpponentTeam] = useState<Team>(TEAMS[1]); // Default RMA
  const [difficulty, setDifficulty] = useState<'amateur' | 'champion' | 'legende'>('champion');
  const [matchDuration, setMatchDuration] = useState<number>(60); // 1 minute in seconds
  
  // Active Match outcome memory
  const [activeMatchScore, setActiveMatchScore] = useState<{ home: number; away: number; stats: IMatchStats; goals: GoalEvent[] } | null>(null);

  // Tournament hook callback bridge (memorizes tournament callback inside the canvas game)
  const [tournamentCallback, setTournamentCallback] = useState<((homeScore: number, awayScore: number) => void) | null>(null);

  const startFriendlyMatch = () => {
    setActiveMatchScore(null);
    setTournamentCallback(null);
    setCurrentView('match');
    playWhistle('short');
    startCrowdAmbient();
  };

  const startChampionshipMode = () => {
    setCurrentView('tournament');
    playWhistle('double');
  };

  const handleMatchFinished = (homeScore: number, awayScore: number, stats: IMatchStats, goals: GoalEvent[]) => {
    stopCrowdAmbient();
    
    // Save results for display
    setActiveMatchScore({
      home: homeScore,
      away: awayScore,
      stats,
      goals
    });

    // If it was played within a tournament round, trigger the callback to save points
    if (tournamentCallback) {
      tournamentCallback(homeScore, awayScore);
    }

    setCurrentView('stats');
  };

  const handleStatsContinue = () => {
    if (tournamentCallback) {
      // Return to tournament dashboard rather than friendly menu
      setCurrentView('tournament');
      setTournamentCallback(null);
    } else {
      setCurrentView('menu');
    }
  };

  // Launch a match requested by the tournament dashboard
  const handleTournamentPlayMatch = (oppTeam: Team, callback: (homeG: number, awayG: number) => void) => {
    setOpponentTeam(oppTeam);
    setTournamentCallback(() => callback);
    setCurrentView('match');
    startCrowdAmbient();
  };

  return (
    <div className="min-h-screen bg-zinc-950 font-sans pb-12">
      
      {/* Visual Navigation Header */}
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-[#0a0f1a] sticky top-0 z-50 shadow-md">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-lg flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-blue-500/10">
            ⚽
          </div>
          <h1 className="text-xl font-bold tracking-tight uppercase italic text-white font-mono flex items-center gap-1.5">
            Delka Pro League <span className="text-cyan-400 font-black tracking-widest bg-cyan-950/40 px-1.5 py-0.5 border border-cyan-500/30 text-xs rounded">PES 16 ED.</span>
          </h1>
        </div>
        
        <nav className="flex gap-6 text-[11px] md:text-xs font-bold uppercase tracking-widest h-full items-center">
          <button 
            onClick={() => { setCurrentView('menu'); stopCrowdAmbient(); }}
            className={`transition-colors h-full px-2 border-b-2 flex items-center ${currentView === 'menu' ? 'text-blue-400 border-blue-500' : 'text-zinc-400 border-transparent hover:text-white'}`}
          >
            Exhibition
          </button>
          <button 
            onClick={() => { startChampionshipMode(); }}
            className={`transition-colors h-full px-2 border-b-2 flex items-center ${currentView === 'tournament' ? 'text-blue-400 border-blue-500' : 'text-zinc-400 border-transparent hover:text-white'}`}
          >
            Tournoi & Ligue
          </button>
        </nav>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-[9px] text-white/40 uppercase font-extrabold leading-none">Profil Manager</p>
            <span className="text-xs font-semibold text-zinc-200">TACTICIEN_ELITE</span>
          </div>
          <div className="w-10 h-10 rounded-full border-2 border-blue-500/50 p-0.5">
            <div className="w-full h-full bg-slate-800 rounded-full flex items-center justify-center text-base">🤵</div>
          </div>
        </div>
      </header>

      {/* Main Container Views Switcher */}
      <main className="max-w-7xl mx-auto px-4 mt-6">
        
        {currentView === 'menu' && (
          <div className="space-y-6">
            
            {/* Immersive Welcome Banner */}
            <div className="bg-[radial-gradient(circle_at_center,_#0b1632_0%,_#050812_100%)] border border-cyan-500/20 rounded-3xl p-6 md:p-10 relative overflow-hidden shadow-2xl">
              {/* Soft decorative grid lines */}
              <div className="absolute inset-0 bg-[linear-gradient(rgba(6,182,212,0.03)_1px,_transparent_1px),_linear-gradient(90deg,_rgba(6,182,212,0.03)_1px,_transparent_1px)] bg-[size:32px_32px] pointer-events-none" />
              
              <div className="relative z-10 max-w-xl">
                <span className="text-xs bg-cyan-500/20 text-cyan-400 font-bold tracking-widest px-3.5 py-1.5 rounded-full border border-cyan-500/30 uppercase font-mono">
                  ★ CONSOLE ARCADE - SENSATION PES 2016 ★
                </span>
                <h2 className="text-3xl md:text-5xl font-black mt-4 tracking-tight leading-none text-white uppercase italic">
                  DIRIGE TON ONZE MASCULIN EN LIVE
                </h2>
                <p className="text-slate-350 text-sm mt-3 leading-relaxed">
                  Sélectionnez votre club de légende et profitez du moteur physique rétro de 2016 ! Les flèches d'état de forme (<span className="text-rose-400 font-bold">↑</span> <span className="text-amber-400 font-bold">↗</span> <span className="text-emerald-400 font-bold">→</span>) influencent en temps réel les performances individuelles, la vitesse et la précision de vos transmissions.
                </p>

                {/* Main Action launch buttons */}
                <div className="flex flex-col sm:flex-row gap-4 mt-6">
                  <button
                    onClick={startFriendlyMatch}
                    className="py-3.5 px-6 font-black text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 rounded-xl transition-all shadow-lg shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 text-xs uppercase tracking-wider cursor-pointer font-mono"
                  >
                    <Play size={18} fill="currentColor" /> MATCH AMICAL
                  </button>

                  <button
                    onClick={startChampionshipMode}
                    className="py-3.5 px-6 font-black text-slate-200 bg-slate-900 border border-white/10 hover:bg-slate-800 rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 text-xs uppercase tracking-wider cursor-pointer font-mono"
                  >
                    <Trophy size={16} className="text-amber-400" /> MODE CHAMPIONNAT (30 CLUBS)
                  </button>
                </div>
              </div>

              {/* Graphical soccer backdrop with glow */}
              <div className="absolute right-6 bottom-4 opacity-10 pointer-events-none text-[200px] select-none text-blue-500">
                ⚽
              </div>
            </div>

             {/* Quick Game Settings Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              
              {/* Star Rating Match Info */}
              <div className="bg-[#0b101d] border border-white/10 p-5 rounded-2xl flex flex-col justify-between shadow-xl">
                <div>
                  <h3 className="text-xs font-black tracking-wider text-slate-350 mb-3 flex items-center gap-1.5">
                    <Activity size={14} className="text-blue-400" /> CONFIGURER LA CONFRONTATION
                  </h3>
                  
                  {/* Selectors Match duration */}
                  <label className="block text-xs text-zinc-500 font-semibold mb-1">DURÉE DU MATCH EN TEMPS RÉEL :</label>
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    {[
                      { label: '1 Min', value: 60 },
                      { label: '2 Mins', value: 120 },
                      { label: '3 Mins', value: 180 }
                    ].map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => setMatchDuration(opt.value)}
                        className={`py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                          matchDuration === opt.value ? 'bg-blue-500/20 text-blue-400 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.15)]' : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Selectors Match difficulty */}
                  <label className="block text-xs text-zinc-500 font-semibold mb-1">NIVEAU DE L'I.A. ADVERSE :</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Amateur', value: 'amateur' as const },
                      { label: 'Champion', value: 'champion' as const },
                      { label: 'Légende', value: 'legende' as const }
                    ].map(diff => (
                      <button
                        key={diff.value}
                        onClick={() => setDifficulty(diff.value)}
                        className={`py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                          difficulty === diff.value ? 'bg-blue-500/20 text-blue-400 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.15)]' : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900'
                        }`}
                      >
                        {diff.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-white/5 flex items-center gap-1.5 text-[10px] text-zinc-500">
                  <HelpCircle size={10} className="text-blue-500/60" />
                  <span>Le temps de jeu simulera 90 minutes de suspense intense !</span>
                </div>
              </div>

              {/* Team selection highlight card User */}
              <div 
                style={{ borderTopColor: userTeam.primaryColor }}
                className="bg-[#0b101d] border border-white/10 border-t-4 p-5 rounded-2xl flex flex-col justify-between shadow-xl"
              >
                <div>
                  <h3 className="text-xs font-black tracking-wider text-slate-350 mb-2 flex items-center justify-between">
                    <span>VOTRE ÉQUIPE</span>
                    <span className="text-yellow-400 font-mono">ATT : {userTeam.attack}</span>
                  </h3>
                  <div className="flex items-center gap-3 py-3">
                    <span className="text-5xl filter drop-shadow-md">{userTeam.emoji}</span>
                    <div>
                      <h4 className="font-extrabold text-white text-base leading-snug">{userTeam.name}</h4>
                      <p className="text-xs text-zinc-500 font-semibold font-mono">Vedette: {userTeam.keyPlayers[0]}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-950/40 border border-white/5 p-2.5 rounded-lg text-[10px] text-zinc-400 space-y-1">
                  <p>🛡️ Milieu : <span className="font-bold text-zinc-200">{userTeam.midfield}</span></p>
                  <p>⚔️ Défense : <span className="font-bold text-zinc-200">{userTeam.defense}</span></p>
                </div>
              </div>

              {/* Team selection highlight card Opponent */}
              <div 
                style={{ borderTopColor: opponentTeam.primaryColor }}
                className="bg-[#0b101d] border border-white/10 border-t-4 p-5 rounded-2xl flex flex-col justify-between shadow-xl"
              >
                <div>
                  <h3 className="text-xs font-black tracking-wider text-slate-350 mb-2 flex items-center justify-between">
                    <span>OPPOSANT AMICAL</span>
                    <span className="text-yellow-400 font-mono">ATT : {opponentTeam.attack}</span>
                  </h3>
                  <div className="flex items-center gap-3 py-3">
                    <span className="text-5xl filter drop-shadow-md">{opponentTeam.emoji}</span>
                    <div>
                      <h4 className="font-extrabold text-white text-base leading-snug">{opponentTeam.name}</h4>
                      <p className="text-xs text-zinc-500 font-semibold font-mono">Vedette: {opponentTeam.keyPlayers[0]}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-950/40 border border-white/5 p-2.5 rounded-lg text-[10px] text-zinc-400 overflow-hidden">
                  <p className="truncate text-slate-400">Match Amical Rapide</p>
                </div>
              </div>

            </div>

            {/* Complete Team Selector section */}
            <div className="bg-[#0b101d] p-5 rounded-2xl border border-white/10 shadow-xl">
              <h3 className="text-sm font-black tracking-wide text-zinc-100 mb-3 flex items-center gap-1.5 uppercase italic">
                <Compass size={14} className="text-blue-400" /> CHOISISSEZ VOTRE ÉQUIPE POUR LE MATCH Rapide
              </h3>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 my-4 border-t border-white/5 pt-5">
                <div>
                  <p className="text-xs text-blue-400 font-extrabold mb-3 font-mono">★ SÉLECTIONNEZ VOTRE CLUB :</p>
                  <TeamSelector 
                    onSelectTeam={(team) => {
                      setUserTeam(team);
                      playWhistle('short');
                    }} 
                    selectedTeamId={userTeam.id} 
                  />
                </div>

                <div>
                  <p className="text-xs text-cyan-400 font-extrabold mb-3 font-mono">★ SÉLECTIONNEZ VOTRE ADVERSAIRE :</p>
                  <TeamSelector 
                    onSelectTeam={(team) => {
                      setOpponentTeam(team);
                    }} 
                    selectedTeamId={opponentTeam.id} 
                  />
                </div>
              </div>
            </div>

            {/* Live Player Roster & Stats Inspect Table */}
            <TeamRosterStats team={userTeam} />

          </div>
        )}

        {/* Live Pitch Simulation view */}
        {currentView === 'match' && (
          <PitchCanvas
            userTeam={userTeam}
            opponentTeam={opponentTeam}
            matchDurationSec={matchDuration}
            onQuit={() => {
              stopCrowdAmbient();
              setCurrentView('menu');
            }}
            onMatchFinished={handleMatchFinished}
          />
        )}

        {/* Post-match summary report */}
        {currentView === 'stats' && activeMatchScore && (
          <MatchStats
            homeTeam={userTeam}
            awayTeam={opponentTeam}
            homeScore={activeMatchScore.home}
            awayScore={activeMatchScore.away}
            stats={activeMatchScore.stats}
            goals={activeMatchScore.goals}
            onContinue={handleStatsContinue}
          />
        )}

        {/* Championship Season hub dashboard */}
        {currentView === 'tournament' && (
          <TournamentDashboard
            userTeam={userTeam}
            onPlayMatch={handleTournamentPlayMatch}
            onQuit={() => setCurrentView('menu')}
          />
        )}

      </main>

    </div>
  );
}
