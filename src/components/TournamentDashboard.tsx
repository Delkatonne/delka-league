import React, { useState, useEffect } from 'react';
import { Team, DelkaTournament, Standing, Fixture, KnockoutMatch, GroupInfo } from '../types';
import { TEAMS } from '../data/teams';
import { Trophy, Award, Calendar, ChevronRight, Zap, RefreshCw, BarChart3, Star, ShieldAlert, Award as MedalIcon, AlertCircle } from 'lucide-react';
import { playWhistle } from '../utils/audio';

interface TournamentDashboardProps {
  userTeam: Team;
  onPlayMatch: (opponent: Team, onMatchComplete: (homeScore: number, awayScore: number) => void) => void;
  onQuit: () => void;
}

export default function TournamentDashboard({
  userTeam,
  onPlayMatch,
  onQuit
}: TournamentDashboardProps) {
  const [tournament, setTournament] = useState<DelkaTournament | null>(null);
  const [activeTab, setActiveTab] = useState<'fixtures' | 'standings' | 'knockout'>('standings');
  const [selectedGroupTab, setSelectedGroupTab] = useState<string>('A');

  // Load or initialize tournament
  useEffect(() => {
    const saved = localStorage.getItem(`delka_cup_tournament_${userTeam.id}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.groups && parsed.standings) {
          setTournament(parsed);
          return;
        }
      } catch (e) {
        // fall back to generation on parsing failure
      }
    }

    // GENERATE DELKA CUP WORLD-CLASS COMPETITION (30 Teams partitioned into 6 groups of 5)
    // 1. Shuffle teams and group them
    const otherTeams = TEAMS.filter(t => t.id !== userTeam.id);
    const shuffledOthers = [...otherTeams].sort(() => Math.random() - 0.5);

    // Group allocation
    const groupNames = ['A', 'B', 'C', 'D', 'E', 'F'];
    const groupInfos: GroupInfo[] = [];

    // Group A starts with userTeam!
    const groupATeamIds = [userTeam.id, ...shuffledOthers.slice(0, 4).map(t => t.id)];
    groupInfos.push({ name: 'A', teamIds: groupATeamIds });

    // Other groups have 5 teams each
    for (let i = 1; i < 6; i++) {
      const startIndex = 4 + (i - 1) * 5;
      const teamIds = shuffledOthers.slice(startIndex, startIndex + 5).map(t => t.id);
      groupInfos.push({ name: groupNames[i], teamIds });
    }

    // 2. Initialize Standings for all 30 teams with groupId annotated
    const initialStandings: Standing[] = TEAMS.map(team => {
      return {
        teamId: team.id,
        teamName: team.name,
        emoji: team.emoji,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        points: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0
      };
    });

    // 3. Generate elegante Group stages fixtures for all groups (5 Rounds)
    // PREDEFINED elegant circle round-robin matches indices for 5 teams (0 to 4 in group)
    const groupMatchPairs = [
      // Round 1: 0 vs 1, 2 vs 3 (4 has bye)
      { round: 1, homeIdx: 0, awayIdx: 1 },
      { round: 1, homeIdx: 2, awayIdx: 3 },
      // Round 2: 0 vs 2, 4 vs 1 (3 has bye)
      { round: 2, homeIdx: 0, awayIdx: 2 },
      { round: 2, homeIdx: 4, awayIdx: 1 },
      // Round 3: 0 vs 3, 4 vs 2 (1 has bye)
      { round: 3, homeIdx: 0, awayIdx: 3 },
      { round: 3, homeIdx: 4, awayIdx: 2 },
      // Round 4: 0 vs 4, 1 vs 3 (2 has bye)
      { round: 4, homeIdx: 0, awayIdx: 4 },
      { round: 4, homeIdx: 1, awayIdx: 3 },
      // Round 5: 1 vs 2, 3 vs 4 (0 has bye)
      { round: 5, homeIdx: 1, awayIdx: 2 },
      { round: 5, homeIdx: 3, awayIdx: 4 }
    ];

    const fixturesList: Fixture[] = [];
    groupInfos.forEach(group => {
      groupMatchPairs.forEach((pair, index) => {
        const homeId = group.teamIds[pair.homeIdx];
        const awayId = group.teamIds[pair.awayIdx];
        
        fixturesList.push({
          id: `group_${group.name}_R${pair.round}_M${index}`,
          round: pair.round,
          homeTeamId: homeId,
          awayTeamId: awayId,
          isPlayed: false
        });
      });
    });

    const newTournament: DelkaTournament = {
      userTeamId: userTeam.id,
      stage: 'GROUPS',
      currentRound: 1,
      groups: groupInfos,
      standings: initialStandings,
      fixtures: fixturesList,
      knockoutMatches: []
    };

    setTournament(newTournament);
    localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(newTournament));
  }, [userTeam]);

  if (!tournament) return null;

  // Find user's active fixture in the current stage/round
  let userFixture: Fixture | null = null;
  let userKnockoutMatch: KnockoutMatch | null = null;

  if (tournament.stage === 'GROUPS') {
    userFixture = tournament.fixtures.find(
      f => f.round === tournament.currentRound && 
           !f.isPlayed && 
           (f.homeTeamId === userTeam.id || f.awayTeamId === userTeam.id)
    ) || null;
  } else {
    // Knockout match for user
    userKnockoutMatch = tournament.knockoutMatches.find(
      m => m.stage === tournament.stage && 
           !m.isPlayed && 
           (m.homeTeamId === userTeam.id || m.awayTeamId === userTeam.id)
    ) || null;
  }

  // Check if all games in current round/stage are played or simulated
  const isCurentStageRoundCompleted = () => {
    if (tournament.stage === 'GROUPS') {
      const activeRoundFixtures = tournament.fixtures.filter(f => f.round === tournament.currentRound);
      return activeRoundFixtures.every(f => f.isPlayed);
    } else {
      const activeStageMatches = tournament.knockoutMatches.filter(m => m.stage === tournament.stage);
      return activeStageMatches.every(m => m.isPlayed);
    }
  };

  // Helper score simulator
  const simulateFixtureScore = (home: Team, away: Team) => {
    // Calculate relative weights
    const homePower = (home.attack + home.midfield*0.5 + home.defense*0.3);
    const awayPower = (away.attack + away.midfield*0.5 + away.defense*0.3);
    const diff = homePower - awayPower;

    let baseHomeLambda = 1.35 + (diff / 25) + 0.15; // +0.15 home advantage
    let baseAwayLambda = 1.25 - (diff / 25);

    baseHomeLambda = Math.max(0.2, baseHomeLambda);
    baseAwayLambda = Math.max(0.2, baseAwayLambda);

    // Poisson-approximation random draw
    const simulatePoisson = (lambda: number) => {
      let L = Math.exp(-lambda);
      let k = 0;
      let p = 1.0;
      do {
        k++;
        p *= Math.random();
      } while (p > L && k < 15);
      return k - 1;
    };

    return {
      homeScore: simulatePoisson(baseHomeLambda),
      awayScore: simulatePoisson(baseAwayLambda)
    };
  };

  // Update standing row with values
  const addStandingStats = (standing: Standing, scored: number, conceded: number) => {
    standing.played += 1;
    standing.goalsFor += scored;
    standing.goalsAgainst += conceded;
    standing.goalDifference = standing.goalsFor - standing.goalsAgainst;
    if (scored > conceded) {
      standing.won += 1;
      standing.points += 3;
    } else if (scored === conceded) {
      standing.drawn += 1;
      standing.points += 1;
    } else {
      standing.lost += 1;
    }
  };

  // Run instant simulation for ALL unplayed companion games in current group round
  const simulateUnplayedGroupMatches = () => {
    if (tournament.stage !== 'GROUPS') return;

    const currentRoundFixtures = tournament.fixtures.filter(f => f.round === tournament.currentRound);
    const updatedStandings = JSON.parse(JSON.stringify(tournament.standings)) as Standing[];
    
    const updatedFixtures = tournament.fixtures.map(f => {
      if (f.round === tournament.currentRound && !f.isPlayed) {
        // Find team weights
        const homeTeam = TEAMS.find(t => t.id === f.homeTeamId)!;
        const awayTeam = TEAMS.find(t => t.id === f.awayTeamId)!;
        const res = simulateFixtureScore(homeTeam, awayTeam);

        // Update standings for both teams
        const homeStanding = updatedStandings.find(s => s.teamId === f.homeTeamId)!;
        const awayStanding = updatedStandings.find(s => s.teamId === f.awayTeamId)!;
        
        addStandingStats(homeStanding, res.homeScore, res.awayScore);
        addStandingStats(awayStanding, res.awayScore, res.homeScore);

        return {
          ...f,
          homeScore: res.homeScore,
          awayScore: res.awayScore,
          isPlayed: true
        };
      }
      return f;
    });

    const nextTournament: DelkaTournament = {
      ...tournament,
      fixtures: updatedFixtures,
      standings: updatedStandings
    };

    setTournament(nextTournament);
    localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(nextTournament));
  };

  // Triggered when user plays their group match
  const playUserGroupMatch = () => {
    if (!userFixture) return;
    const isUserHome = userFixture.homeTeamId === userTeam.id;
    const opponentId = isUserHome ? userFixture.awayTeamId : userFixture.homeTeamId;
    const opponentTeamObj = TEAMS.find(t => t.id === opponentId)!;

    onPlayMatch(opponentTeamObj, (userGoals, oppGoals) => {
      const homeScore = isUserHome ? userGoals : oppGoals;
      const awayScore = isUserHome ? oppGoals : userGoals;

      // Update fixtures
      const updatedFixtures = tournament.fixtures.map(f => {
        if (f.id === userFixture?.id) {
          return {
            ...f,
            homeScore,
            awayScore,
            isPlayed: true
          };
        }
        return f;
      });

      // Update standings
      const updatedStandings = JSON.parse(JSON.stringify(tournament.standings)) as Standing[];
      const homeStanding = updatedStandings.find(s => s.teamId === userFixture?.homeTeamId)!;
      const awayStanding = updatedStandings.find(s => s.teamId === userFixture?.awayTeamId)!;

      addStandingStats(homeStanding, homeScore, awayScore);
      addStandingStats(awayStanding, awayScore, homeScore);

      const nextTournament: DelkaTournament = {
        ...tournament,
        fixtures: updatedFixtures,
        standings: updatedStandings
      };

      setTournament(nextTournament);
      localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(nextTournament));
    });
  };

  // Progression from Round 5 to Round of 16
  const progressToKnockoutStage = () => {
    if (tournament.stage !== 'GROUPS') return;

    // Rank all 6 groups
    const qualifiedTeamIds: string[] = [];
    const thirdPlacedTeams: Standing[] = [];

    tournament.groups.forEach(g => {
      // Find all standings of the group
      const groupStandings = tournament.standings.filter(s => g.teamIds.includes(s.teamId));
      
      // Sort group standings: pts, gd, gs
      const sortedGroup = [...groupStandings].sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
        return b.goalsFor - a.goalsFor;
      });

      // Top 2 automatically qualify
      qualifiedTeamIds.push(sortedGroup[0].teamId);
      qualifiedTeamIds.push(sortedGroup[1].teamId);

      // Save 3rd place for comparison
      thirdPlacedTeams.push(sortedGroup[2]);
    });

    // Sort 3rd placed teams across all groups: pts, gd, gs
    const bestThirdPlaced = [...thirdPlacedTeams].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
      return b.goalsFor - a.goalsFor;
    });

    // Top 4 progress
    const top4ThirdPlacedIds = bestThirdPlaced.slice(0, 4).map(s => s.teamId);
    qualifiedTeamIds.push(...top4ThirdPlacedIds);

    // Secure the pool of qualified teams
    const qualifiedTeams = TEAMS.filter(t => qualifiedTeamIds.includes(t.id));

    // Sort them based on their standings overall points to seed them beautifully
    const sortedQualified = [...qualifiedTeams].sort((a, b) => {
      const standA = tournament.standings.find(s => s.teamId === a.id)!;
      const standB = tournament.standings.find(s => s.teamId === b.id)!;
      if (standB.points !== standA.points) return standB.points - standA.points;
      return standB.goalDifference - standA.goalDifference;
    });

    // Generate 8 knockout matches for R16
    // Seed: 1st vs 16th, 2nd vs 15th, etc
    const knockoutMatchesList: KnockoutMatch[] = [];
    for (let i = 0; i < 8; i++) {
      const homeTeam = sortedQualified[i];
      const awayTeam = sortedQualified[15 - i];
      knockoutMatchesList.push({
        id: `R16_M${i}`,
        stage: 'R16',
        homeTeamId: homeTeam.id,
        awayTeamId: awayTeam.id,
        isPlayed: false
      });
    }

    const updatedTournament: DelkaTournament = {
      ...tournament,
      stage: 'R16',
      currentRound: 1,
      knockoutMatches: knockoutMatchesList
    };

    setTournament(updatedTournament);
    setActiveTab('knockout');
    localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(updatedTournament));
    playWhistle('double');
  };

  // Advanced Knockout fixture simulation
  const simulateUnplayedKnockoutMatches = () => {
    if (tournament.stage === 'GROUPS' || tournament.stage === 'CHAMPION') return;

    const updatedKnockouts = tournament.knockoutMatches.map(m => {
      if (m.stage === tournament.stage && !m.isPlayed) {
        const homeTeam = TEAMS.find(t => t.id === m.homeTeamId)!;
        const awayTeam = TEAMS.find(t => t.id === m.awayTeamId)!;
        const res = simulateFixtureScore(homeTeam, awayTeam);

        let finalWinner = '';
        let hPen = undefined;
        let aPen = undefined;

        if (res.homeScore > res.awayScore) {
          finalWinner = m.homeTeamId;
        } else if (res.homeScore < res.awayScore) {
          finalWinner = m.awayTeamId;
        } else {
          // Penalty shootout simulation on draw
          hPen = Math.floor(Math.random() * 3) + 4; // 4 or 5 or 6
          aPen = Math.floor(Math.random() * 3) + 3; // 3 or 4 or 5
          if (hPen === aPen) hPen++;
          finalWinner = hPen > aPen ? m.homeTeamId : m.awayTeamId;
        }

        return {
          ...m,
          homeScore: res.homeScore,
          awayScore: res.awayScore,
          isPlayed: true,
          winnerTeamId: finalWinner,
          homePenalties: hPen,
          awayPenalties: aPen
        };
      }
      return m;
    });

    const nextTournament: DelkaTournament = {
      ...tournament,
      knockoutMatches: updatedKnockouts
    };

    setTournament(nextTournament);
    localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(nextTournament));
  };

  // Play User's active knockout match live on pitch!
  const playUserKnockoutMatch = () => {
    if (!userKnockoutMatch) return;
    const isUserHome = userKnockoutMatch.homeTeamId === userTeam.id;
    const opponentId = isUserHome ? userKnockoutMatch.awayTeamId : userKnockoutMatch.homeTeamId;
    const opponentTeamObj = TEAMS.find(t => t.id === opponentId)!;

    onPlayMatch(opponentTeamObj, (userGoals, oppGoals) => {
      const homeScore = isUserHome ? userGoals : oppGoals;
      const awayScore = isUserHome ? oppGoals : userGoals;

      let finalWinner = '';
      let hPen = undefined;
      let aPen = undefined;

      if (homeScore > awayScore) {
        finalWinner = userKnockoutMatch!.homeTeamId;
      } else if (homeScore < awayScore) {
        finalWinner = userKnockoutMatch!.awayTeamId;
      } else {
        // Penalty sudden death automatic coin flip simulation for fairness & excitement
        const userWonShootout = Math.random() < 0.52;
        hPen = userWonShootout ? 5 : 4;
        aPen = userWonShootout ? 4 : 5;
        if (!isUserHome) {
          const temp = hPen;
          hPen = aPen;
          aPen = temp;
        }
        finalWinner = hPen > aPen ? userKnockoutMatch!.homeTeamId : userKnockoutMatch!.awayTeamId;
      }

      const updatedKnockouts = tournament.knockoutMatches.map(m => {
        if (m.id === userKnockoutMatch?.id) {
          return {
            ...m,
            homeScore,
            awayScore,
            isPlayed: true,
            winnerTeamId: finalWinner,
            homePenalties: hPen,
            awayPenalties: aPen
          };
        }
        return m;
      });

      const nextTournament: DelkaTournament = {
        ...tournament,
        knockoutMatches: updatedKnockouts
      };

      setTournament(nextTournament);
      localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(nextTournament));
    });
  };

  // Progress to QUARTER, SEMI, FINAL, or crown Champ!
  const progressToNextKnockoutStage = () => {
    const activeStage = tournament.stage;
    const currentMatches = tournament.knockoutMatches.filter(m => m.stage === activeStage);
    const winners = currentMatches.map(m => m.winnerTeamId!);

    if (activeStage === 'R16') {
      // Create 4 Quarter final matches
      const quarterList: KnockoutMatch[] = [];
      for (let i = 0; i < 4; i++) {
        quarterList.push({
          id: `QUARTER_M${i}`,
          stage: 'QUARTER',
          homeTeamId: winners[i * 2],
          awayTeamId: winners[i * 2 + 1],
          isPlayed: false
        });
      }

      const updated: DelkaTournament = {
        ...tournament,
        stage: 'QUARTER',
        knockoutMatches: [...tournament.knockoutMatches, ...quarterList]
      };
      setTournament(updated);
      localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(updated));

    } else if (activeStage === 'QUARTER') {
      // Create 2 Semi final matches
      const semiList: KnockoutMatch[] = [];
      for (let i = 0; i < 2; i++) {
        semiList.push({
          id: `SEMI_M${i}`,
          stage: 'SEMI',
          homeTeamId: winners[i * 2],
          awayTeamId: winners[i * 2 + 1],
          isPlayed: false
        });
      }

      const updated: DelkaTournament = {
        ...tournament,
        stage: 'SEMI',
        knockoutMatches: [...tournament.knockoutMatches, ...semiList]
      };
      setTournament(updated);
      localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(updated));

    } else if (activeStage === 'SEMI') {
      // Create final match
      const finalMatch: KnockoutMatch = {
        id: 'FINAL_MATCH',
        stage: 'FINAL',
        homeTeamId: winners[0],
        awayTeamId: winners[1],
        isPlayed: false
      };

      const updated: DelkaTournament = {
        ...tournament,
        stage: 'FINAL',
        knockoutMatches: [...tournament.knockoutMatches, finalMatch]
      };
      setTournament(updated);
      localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(updated));

    } else if (activeStage === 'FINAL') {
      // Complete! Grand Champion!
      const updated: DelkaTournament = {
        ...tournament,
        stage: 'CHAMPION',
        winnerTeamId: winners[0]
      };
      setTournament(updated);
      localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(updated));
    }

    playWhistle('double');
  };

  const nextGroupRound = () => {
    if (tournament.currentRound >= 5) {
      progressToKnockoutStage();
      return;
    }

    const updated: DelkaTournament = {
      ...tournament,
      currentRound: tournament.currentRound + 1
    };
    setTournament(updated);
    localStorage.setItem(`delka_cup_tournament_${userTeam.id}`, JSON.stringify(updated));
  };

  const resetTournament = () => {
    if (confirm('Voulez-vous réinitialiser le tournoi à zéro ? Toutes vos données de jeu du groupe seront effacées.')) {
      localStorage.removeItem(`delka_cup_tournament_${userTeam.id}`);
      window.location.reload();
    }
  };

  // Helper labels for knockout stages
  const getStageTitle = (stage: string) => {
    switch (stage) {
      case 'GROUPS': return `PHASE DE GROUPES - JOURNÉE ${tournament.currentRound} / 5`;
      case 'R16': return 'HUITIÈMES DE FINALE';
      case 'QUARTER': return 'QUARTS DE FINALE';
      case 'SEMI': return 'DEMI-FINALES';
      case 'FINAL': return 'GRANDE FINALE DELKA CUP';
      case 'CHAMPION': return 'TOURNOI TERMINÉ';
      default: return stage;
    }
  };

  // Find standings sorted for specific selected group
  const getGroupStandings = (groupLetter: string) => {
    const group = tournament.groups.find(g => g.name === groupLetter);
    if (!group) return [];
    
    // Filter and sort
    const groupStandings = tournament.standings.filter(s => group.teamIds.includes(s.teamId));
    return [...groupStandings].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
      return b.goalsFor - a.goalsFor;
    });
  };

  const groupLetters = ['A', 'B', 'C', 'D', 'E', 'F'];

  // Check if user is still qualified/in the tournament
  const isUserStillInTournament = () => {
    if (tournament.stage === 'GROUPS') return true;
    
    // Check if user has an unplayed or won knockout match in active stage, or survived the prior stage
    const matches = tournament.knockoutMatches;
    
    // Find last stage match
    const activeStage = tournament.stage;
    if (activeStage === 'CHAMPION') {
      return tournament.winnerTeamId === userTeam.id;
    }

    const userMatchInActiveStage = matches.find(m => m.stage === activeStage && (m.homeTeamId === userTeam.id || m.awayTeamId === userTeam.id));
    if (userMatchInActiveStage) return true;

    // Check if user won in previous stages
    const previousStages: Array<'R16' | 'QUARTER' | 'SEMI' | 'FINAL'> = [];
    if (activeStage === 'FINAL') previousStages.push('R16', 'QUARTER', 'SEMI');
    if (activeStage === 'SEMI') previousStages.push('R16', 'QUARTER');
    if (activeStage === 'QUARTER') previousStages.push('R16');

    if (previousStages.length === 0) return false;

    // Must have won all prior matches
    const allUserPriorMatches = matches.filter(m => previousStages.includes(m.stage) && (m.homeTeamId === userTeam.id || m.awayTeamId === userTeam.id));
    return allUserPriorMatches.every(m => m.winnerTeamId === userTeam.id);
  };

  const userStillAlive = isUserStillInTournament();

  return (
    <div className="w-full max-w-6xl mx-auto bg-[#050811] text-white rounded-2xl p-6 border border-white/5 shadow-2xl">
      
      {/* Upper Info row */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-white/5 pb-5 mb-6">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-blue-950/40 border border-blue-900/50 text-blue-400 rounded-xl">
            <Trophy size={28} className="text-yellow-400 animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] tracking-widest text-blue-400 font-mono font-bold uppercase">MODE COMPÉTITION OFFICIELE</span>
            <h1 className="text-xl font-black tracking-tight uppercase italic text-zinc-150 font-mono">DELKA PRO LEAGUE CUP</h1>
            <p className="text-xs text-zinc-400">
              Guidé par <span className="text-yellow-450 font-semibold">{userTeam.emoji} {userTeam.name}</span> • 30 Équipes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={resetTournament}
            className="flex items-center gap-1.5 px-3 py-2 text-xs border border-white/10 rounded-lg hover:bg-slate-800/60 transition-colors text-zinc-400 font-mono cursor-pointer"
          >
            <RefreshCw size={12} /> Réinitialiser
          </button>
          
          <button 
            onClick={onQuit} 
            className="px-3.5 py-2 text-xs bg-zinc-900 hover:bg-zinc-800 rounded-lg border border-white/5 font-bold font-mono cursor-pointer"
          >
            Retour au Menu
          </button>
        </div>
      </div>

      {/* Main Alert Info when crown champ */}
      {tournament.stage === 'CHAMPION' && (
        <div className="mb-6 p-6 bg-yellow-950/40 border border-yellow-600/40 rounded-2xl text-center flex flex-col items-center">
          <Trophy size={64} className="text-yellow-400 animate-bounce mb-3" />
          <h2 className="text-2xl font-black text-yellow-400 font-mono uppercase italic tracking-wider">CUP CHAMPION !!!</h2>
          <p className="text-sm mt-1 max-w-lg text-zinc-300">
            L'équipe de{' '}
            <span className="font-extrabold text-white text-base">
              {TEAMS.find(t => t.id === tournament.winnerTeamId)?.emoji} {TEAMS.find(t => t.id === tournament.winnerTeamId)?.name}
            </span>{' '}
            remporte officiellement la Delka Cup 2026 après un parcours légendaire !
          </p>
          <button 
            onClick={resetTournament}
            className="mt-4 px-6 py-2.5 bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-black font-extrabold text-xs tracking-wider rounded-xl uppercase shadow font-mono cursor-pointer"
          >
            Nouveau Tournoi
          </button>
        </div>
      )}

      {/* Survival notification state */}
      {tournament.stage !== 'GROUPS' && tournament.stage !== 'CHAMPION' && !userStillAlive && (
        <div className="mb-6 p-4 bg-red-950/30 border border-red-900/30 rounded-xl flex items-center gap-3">
          <ShieldAlert className="text-red-400 shrink-0" size={20} />
          <div>
            <p className="text-xs font-bold text-red-400 font-mono uppercase">ÉLIMINATION DE {userTeam.name}</p>
            <p className="text-[11px] text-zinc-450 leading-relaxed">
              Votre équipe a été éliminée de la Delka Cup, mais vous pouvez toujours simuler et observer la fin du tournoi ou recommencer une nouvelle compétition !
            </p>
          </div>
        </div>
      )}

      {/* Round Management Dashboard widget */}
      {tournament.stage !== 'CHAMPION' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          
          {/* Main Matches Action Area */}
          <div className="lg:col-span-2 bg-gradient-to-br from-[#0a1122] to-[#04060e] border border-white/5 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-bold py-1 px-3 bg-blue-950/60 text-blue-400 border border-blue-900/40 rounded-full flex items-center gap-1 font-mono uppercase">
                  <Calendar size={11} className="text-cyan-400" /> {getStageTitle(tournament.stage)}
                </span>
                
                {isCurentStageRoundCompleted() ? (
                  <span className="text-[10px] font-bold py-1 px-3.5 bg-emerald-950/60 text-emerald-400 border border-emerald-900/40 rounded-full font-mono uppercase">
                    ✓ Tous joués
                  </span>
                ) : (
                  <span className="text-[10px] font-bold py-1 px-3.5 bg-yellow-950/60 text-yellow-400 border border-yellow-904/40 rounded-full font-mono uppercase animate-pulse">
                    ⚡ Match à jouer
                  </span>
                )}
              </div>

              {/* Show matching fixture list */}
              {tournament.stage === 'GROUPS' ? (
                /* USER'S GROUP FIXTURE GAUGE */
                userFixture ? (
                  <div className="bg-zinc-950/60 rounded-xl border border-white/5 p-4 my-3 text-center">
                    <p className="text-[10px] text-blue-400 font-bold font-mono tracking-wider uppercase mb-3">Votre prochain Match de Poule</p>
                    <div className="flex items-center justify-around">
                      {/* User */}
                      <div className="w-5/12 text-center">
                        <span className="text-4xl block filter drop-shadow">{TEAMS.find(t => t.id === userFixture!.homeTeamId)?.emoji}</span>
                        <span className="font-bold text-xs block text-white mt-1 truncate">{TEAMS.find(t => t.id === userFixture!.homeTeamId)?.name}</span>
                      </div>
                      
                      <div className="font-bold font-mono text-zinc-500 italic text-sm">VS</div>

                      {/* Opponent */}
                      <div className="w-5/12 text-center">
                        <span className="text-4xl block filter drop-shadow">{TEAMS.find(t => t.id === userFixture!.awayTeamId)?.emoji}</span>
                        <span className="font-bold text-xs block text-white mt-1 truncate">{TEAMS.find(t => t.id === userFixture!.awayTeamId)?.name}</span>
                      </div>
                    </div>

                    <button
                      onClick={playUserGroupMatch}
                      className="mt-4 w-full py-2.5 bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-extrabold text-xs tracking-wider font-mono rounded-xl uppercase italic shadow shadow-blue-500/20 transition-all cursor-pointer"
                    >
                      Jouer sur le Terrain
                    </button>
                  </div>
                ) : (
                  <div className="bg-blue-950/15 border border-blue-900/30 rounded-xl p-5 text-center my-3">
                    <MedalIcon className="text-blue-400 mx-auto mb-2" size={24} />
                    <p className="text-xs font-bold text-blue-300 font-mono uppercase">Journée de repos (Bye)</p>
                    <p className="text-[11px] text-zinc-400 mt-1">Votre équipe n'est pas programmée pour cette journée.</p>
                  </div>
                )
              ) : (
                /* KNOCKOUT MATCH DETAILS FOR USER */
                userKnockoutMatch ? (
                  <div className="bg-zinc-950/60 rounded-xl border border-white/5 p-4 my-3 text-center">
                    <p className="text-[10px] text-rose-400 font-bold font-mono tracking-wider uppercase mb-3">CONFRONTATION DIRECTE ÉLIMINATOIRE</p>
                    <div className="flex items-center justify-around">
                      <div className="w-5/12 text-center">
                        <span className="text-4xl block filter drop-shadow">{TEAMS.find(t => t.id === userKnockoutMatch!.homeTeamId)?.emoji}</span>
                        <span className="font-bold text-xs block text-white mt-1 truncate">{TEAMS.find(t => t.id === userKnockoutMatch!.homeTeamId)?.name}</span>
                      </div>
                      <div className="font-black font-mono text-red-500 italic text-sm">KO</div>
                      <div className="w-5/12 text-center">
                        <span className="text-4xl block filter drop-shadow">{TEAMS.find(t => t.id === userKnockoutMatch!.awayTeamId)?.emoji}</span>
                        <span className="font-bold text-xs block text-white mt-1 truncate">{TEAMS.find(t => t.id === userKnockoutMatch!.awayTeamId)?.name}</span>
                      </div>
                    </div>

                    <button
                      onClick={playUserKnockoutMatch}
                      className="mt-4 w-full py-2.5 bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white font-extrabold text-xs tracking-wider font-mono rounded-xl uppercase italic shadow shadow-rose-500/20 transition-all cursor-pointer"
                    >
                      Lancer mon Match Éliminatoire
                    </button>
                  </div>
                ) : (
                  <div className="bg-zinc-950/40 border border-white/5 rounded-xl p-4 my-3 text-center text-zinc-400 text-xs py-7 font-mono">
                    <AlertCircle size={24} className="mx-auto mb-2 text-zinc-550" />
                    Pas de match en cours pour votre club à ce tour.
                  </div>
                )
              )}
            </div>

            {/* Action buttons footer */}
            <div className="mt-4 pt-3 border-t border-white/5 flex flex-col sm:flex-row gap-3">
              {!isCurentStageRoundCompleted() && (
                <button
                  onClick={() => {
                    if (tournament.stage === 'GROUPS') {
                      simulateUnplayedGroupMatches();
                    } else {
                      simulateUnplayedKnockoutMatches();
                    }
                  }}
                  className="flex-1 py-2.5 px-4 font-mono text-xs font-bold border border-cyan-800/40 hover:bg-cyan-950/10 text-cyan-400 rounded-xl transition-colors uppercase tracking-wide cursor-pointer"
                >
                  🚀 Simuler le Reste de la Journée
                </button>
              )}

              {isCurentStageRoundCompleted() && (
                <button
                  onClick={() => {
                    if (tournament.stage === 'GROUPS') {
                      nextGroupRound();
                    } else {
                      progressToNextKnockoutStage();
                    }
                  }}
                  className="flex-1 py-2.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-mono text-xs font-extrabold rounded-xl uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>Passer au tour suivant</span>
                  <ChevronRight size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Quick tournament progress overview statistics sidebar */}
          <div className="bg-[#0c111fd5] border border-white/5 rounded-2xl p-4 shadow-xl flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-bold font-mono tracking-wider uppercase text-zinc-300 border-b border-white/5 pb-2 mb-3">HISTORIQUE DES PHASES</h3>
              <div className="space-y-2 text-[11px] font-mono">
                <div className="flex justify-between items-center py-1">
                  <span className="text-zinc-500">1. Phase de Poules :</span>
                  <span className={tournament.stage === 'GROUPS' ? 'text-blue-400 font-bold animate-pulse' : 'text-zinc-400'}>
                    {tournament.stage === 'GROUPS' ? `Journée ${tournament.currentRound}/5` : 'Terminée ✓'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-t border-white/5">
                  <span className="text-zinc-500">2. Huitièmes :</span>
                  <span className={tournament.stage === 'R16' ? 'text-rose-400 font-bold animate-pulse' : tournament.knockoutMatches.some(m => m.stage==='R16') ? 'Terminés ✓' : 'En attente'}>
                    {tournament.stage === 'R16' ? 'En cours' : tournament.knockoutMatches.some(m => m.stage==='R16') ? 'Terminé ✓' : 'En attente'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-t border-white/5">
                  <span className="text-zinc-500">3. Quarts de finale :</span>
                  <span className={tournament.stage === 'QUARTER' ? 'text-amber-400 font-bold animate-pulse' : tournament.knockoutMatches.some(m => m.stage==='QUARTER') ? 'Terminés ✓' : 'En attente'}>
                    {tournament.stage === 'QUARTER' ? 'En cours' : tournament.knockoutMatches.some(m => m.stage==='QUARTER') ? 'Terminé ✓' : 'En attente'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-t border-white/5">
                  <span className="text-zinc-500">4. Demi-finales :</span>
                  <span className={tournament.stage === 'SEMI' ? 'text-purple-400 font-bold animate-pulse' : tournament.knockoutMatches.some(m => m.stage==='SEMI') ? 'Terminées ✓' : 'En attente'}>
                    {tournament.stage === 'SEMI' ? 'En cours' : tournament.knockoutMatches.some(m => m.stage==='SEMI') ? 'Terminé ✓' : 'En attente'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-t border-white/5">
                  <span className="text-zinc-500">5. Finale :</span>
                  <span className={tournament.stage === 'FINAL' ? 'text-yellow-400 font-bold animate-pulse' : tournament.stage === 'CHAMPION' ? 'Terminée ✓' : 'En attente'}>
                    {tournament.stage === 'FINAL' ? 'En cours' : tournament.stage === 'CHAMPION' ? 'Terminé ✓' : 'En attente'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-white/5 text-[10px] text-zinc-500 flex items-center gap-1 font-mono">
              <Zap size={10} className="text-cyan-400" />
              <span>Les matches simulés prennent en compte les rangs OFF / DEF réel de chaque équipe !</span>
            </div>
          </div>

        </div>
      )}

      {/* Tabs navigation */}
      <div className="flex gap-2 border-b border-white/5 pb-3 mb-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('standings')}
          className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'standings' ? 'bg-zinc-900 border border-white/10 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <BarChart3 size={13} className="text-blue-400" /> CLASSEMENT POULES
        </button>
        <button
          onClick={() => setActiveTab('fixtures')}
          className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'fixtures' ? 'bg-zinc-900 border border-white/10 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Calendar size={13} className="text-cyan-400" /> MATCHS DE POULE
        </button>
        <button
          onClick={() => setActiveTab('knockout')}
          className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'knockout' ? 'bg-zinc-900 border border-white/10 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Trophy size={13} className="text-yellow-400" /> TABLEAU FINAL
        </button>
      </div>

      {/* Active Tab rendering */}
      {activeTab === 'standings' && (
        <div>
          {/* Group Tab letters selector */}
          <div className="flex gap-1 mb-4 bg-zinc-950/60 p-1.5 rounded-xl border border-white/5 w-fit">
            {groupLetters.map(letter => {
              const isSelected = selectedGroupTab === letter;
              return (
                <button
                  key={letter}
                  onClick={() => setSelectedGroupTab(letter)}
                  className={`w-10 h-8 rounded-lg font-bold font-mono text-xs transition-colors cursor-pointer ${
                    isSelected ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:bg-zinc-900'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>

          <p className="text-[10px] text-zinc-500 font-mono mb-2 uppercase select-none">Classement Officiel - Groupe {selectedGroupTab}</p>
          <div className="overflow-x-auto rounded-xl border border-white/5 bg-zinc-950/45">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-zinc-900/60 font-mono text-[10px] text-zinc-400 uppercase select-none">
                  <th className="py-2.5 px-4">POS</th>
                  <th className="py-2.5 px-2">ÉQUIPE</th>
                  <th className="py-2.5 px-3 text-center">J</th>
                  <th className="py-2.5 px-3 text-center">V</th>
                  <th className="py-2.5 px-3 text-center">N</th>
                  <th className="py-2.5 px-3 text-center">D</th>
                  <th className="py-2.5 px-3 text-center">BP</th>
                  <th className="py-2.5 px-3 text-center">BC</th>
                  <th className="py-2.5 px-3 text-center">DIFF</th>
                  <th className="py-2.5 px-4 text-center text-blue-400 font-bold">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {getGroupStandings(selectedGroupTab).map((stand, idx) => {
                  const isUser = stand.teamId === userTeam.id;
                  const isTop2 = idx < 2;
                  return (
                    <tr 
                      key={stand.teamId} 
                      className={`hover:bg-zinc-900/20 transition-colors ${
                        isUser ? 'bg-blue-950/20 border-l-4 border-l-blue-500 font-semibold' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono">
                        <span className={`w-5 h-5 rounded-full inline-flex items-center justify-center font-bold text-[10px] ${
                          isTop2 ? 'bg-emerald-950/40 text-emerald-400' : 'bg-zinc-900/60 text-zinc-400'
                        }`}>
                          {idx + 1}
                        </span>
                      </td>
                      <td className="py-3.5 px-2 font-medium flex items-center gap-1.5 truncate">
                        <span className="text-xl filter drop-shadow">{stand.emoji}</span>
                        <span className={isUser ? 'text-white' : 'text-zinc-300'}>{stand.teamName}</span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono text-zinc-200">{stand.played}</td>
                      <td className="py-3.5 px-3 text-center font-mono text-zinc-400">{stand.won}</td>
                      <td className="py-3.5 px-3 text-center font-mono text-zinc-400">{stand.drawn}</td>
                      <td className="py-3.5 px-3 text-center font-mono text-zinc-400">{stand.lost}</td>
                      <td className="py-3.5 px-3 text-center font-mono text-zinc-400">{stand.goalsFor}</td>
                      <td className="py-3.5 px-3 text-center font-mono text-zinc-400">{stand.goalsAgainst}</td>
                      <td className={`py-3.5 px-3 text-center font-mono ${stand.goalDifference > 0 ? 'text-emerald-400' : stand.goalDifference < 0 ? 'text-rose-400' : 'text-zinc-500'}`}>
                        {stand.goalDifference > 0 ? `+${stand.goalDifference}` : stand.goalDifference}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono text-blue-400 font-black text-sm">{stand.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex gap-4 text-[9px] text-zinc-500 font-mono">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-950 border border-emerald-900 inline-block" /> Les 2 premiers se qualifient pour les Huitièmes de finale.
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-white/20 inline-block" /> Les 4 meilleurs 3èmes de tous les groupes progressent également.
            </span>
          </div>
        </div>
      )}

      {activeTab === 'fixtures' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-2">
            <p className="text-[10px] text-zinc-500 font-mono uppercase select-none">Matches de poule - Journée {tournament.currentRound} / 5</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[460px] overflow-y-auto pr-1">
            {tournament.fixtures
              .filter(f => f.round === tournament.currentRound)
              .map(fixture => {
                const homeTeam = TEAMS.find(t => t.id === fixture.homeTeamId)!;
                const awayTeam = TEAMS.find(t => t.id === fixture.awayTeamId)!;
                const isUserMatch = fixture.homeTeamId === userTeam.id || fixture.awayTeamId === userTeam.id;

                return (
                  <div 
                    key={fixture.id} 
                    className={`p-3.5 rounded-xl border bg-zinc-950/40 hover:bg-zinc-900/30 transition-colors flex items-center justify-between ${
                      isUserMatch ? 'ring-1 ring-blue-500/40 border-blue-500/50' : 'border-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-3 w-5/12 min-w-0">
                      <span className="text-2xl filter drop-shadow select-none">{homeTeam.emoji}</span>
                      <span className={`text-xs font-semibold truncate ${fixture.homeTeamId === userTeam.id ? 'text-blue-400' : 'text-zinc-200'}`}>{homeTeam.name}</span>
                    </div>

                    <div className="px-3 py-1 bg-zinc-900/80 border border-white/5 rounded-lg text-center font-mono font-bold text-xs shrink-0 w-16 select-none">
                      {fixture.isPlayed ? (
                        <span>{fixture.homeScore} - {fixture.awayScore}</span>
                      ) : (
                        <span className="text-zinc-650 text-[10px] tracking-wide uppercase">DÉBUTE</span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 w-5/12 min-w-0 flex-row-reverse text-right">
                      <span className="text-2xl filter drop-shadow select-none">{awayTeam.emoji}</span>
                      <span className={`text-xs font-semibold truncate ${fixture.awayTeamId === userTeam.id ? 'text-blue-400' : 'text-zinc-200'}`}>{awayTeam.name}</span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {activeTab === 'knockout' && (
        <div className="space-y-4">
          <p className="text-[10px] text-zinc-500 font-mono uppercase select-none">Tableau des matches à élimination directe (Huitièmes à Finale)</p>
          
          {tournament.knockoutMatches.length === 0 ? (
            <div className="p-8 text-center text-zinc-500 font-mono text-xs border border-white/5 rounded-2xl bg-zinc-950/30">
              Le tableau final sera généré automatiquement à la fin de la phase de groupes (après la Journée 5).
            </div>
          ) : (
            <div className="space-y-6">
              {['R16', 'QUARTER', 'SEMI', 'FINAL'].map(stageName => {
                const stageMatches = tournament.knockoutMatches.filter(m => m.stage === stageName);
                if (stageMatches.length === 0) return null;

                const getStageLabel = (st: string) => {
                  if (st === 'R16') return 'Huitièmes';
                  if (st === 'QUARTER') return 'Quarts';
                  if (st === 'SEMI') return 'Demi-Finales';
                  return 'Grande Finale';
                };

                return (
                  <div key={stageName} className="p-4 bg-zinc-950/35 border border-white/5 rounded-2xl">
                    <h4 className="text-xs font-bold font-mono text-cyan-400 mb-3 uppercase tracking-wider border-b border-white/5 pb-1 w-full flex justify-between items-center select-none">
                      <span>{getStageLabel(stageName)}</span>
                      <span className="text-[9px] text-zinc-500">{stageMatches.length} Matches</span>
                    </h4>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {stageMatches.map(match => {
                        const hTeam = TEAMS.find(t => t.id === match.homeTeamId)!;
                        const aTeam = TEAMS.find(t => t.id === match.awayTeamId)!;
                        const isPlayed = match.isPlayed;
                        const isUserMatch = match.homeTeamId === userTeam.id || match.awayTeamId === userTeam.id;

                        return (
                          <div 
                            key={match.id} 
                            style={{ borderLeftColor: match.winnerTeamId === hTeam.id ? '#10b981' : match.winnerTeamId === aTeam.id ? '#3b82f6' : 'transparent' }}
                            className={`p-3 rounded-xl bg-zinc-900/60 border border-white/5 flex items-center justify-between transition-colors ${
                              isUserMatch ? 'ring-1 ring-blue-500/50' : ''
                            }`}
                          >
                            <div className="flex flex-col gap-1.5 w-7/12 min-w-0">
                              {/* Home team */}
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-lg shrink-0">{hTeam.emoji}</span>
                                <span className={`text-[11px] font-semibold truncate ${match.winnerTeamId === hTeam.id ? 'text-emerald-400' : 'text-zinc-300'}`}>{hTeam.name}</span>
                              </div>
                              {/* Away team */}
                              <div className="flex items-center gap-2 min-w-0 border-t border-white/5 pt-1.5 mt-0.5">
                                <span className="text-lg shrink-0">{aTeam.emoji}</span>
                                <span className={`text-[11px] font-semibold truncate ${match.winnerTeamId === aTeam.id ? 'text-emerald-400' : 'text-zinc-300'}`}>{aTeam.name}</span>
                              </div>
                            </div>

                            <div className="w-20 bg-zinc-950 rounded-lg border border-white/5 flex flex-col justify-center py-1.5 font-mono font-bold text-center">
                              {isPlayed ? (
                                <div className="text-xs">
                                  <div className="text-zinc-200">{match.homeScore} {match.homePenalties !== undefined && <span className="text-[9px] text-yellow-500">({match.homePenalties})</span>}</div>
                                  <div className="text-zinc-200 border-t border-white/5 mt-1 pt-1">{match.awayScore} {match.awayPenalties !== undefined && <span className="text-[9px] text-yellow-500">({match.awayPenalties})</span>}</div>
                                </div>
                              ) : (
                                <span className="text-zinc-500 text-[9px] uppercase tracking-wider select-none">VIDE</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

    </div>
  );
}
