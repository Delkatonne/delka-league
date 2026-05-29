export interface Player {
  id: string;
  name: string;
  number: number;
  role: 'GK' | 'DEF' | 'MID' | 'FWD';
  // Pitch simulation fields
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX?: number;
  targetY?: number;
  speed: number;
  accuracy: number;
  power: number;
  stamina: number;
  
  // Real stats requested by the user
  vitesse: number;
  tir: number;
  passe: number;
  precision: number;
  defense: number;
  endurance: number;
  condition: 'excellent' | 'good' | 'normal' | 'poor' | 'terrible';
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  textColor: string;
  emoji: string;
  rating: number; // 1 to 5 stars
  attack: number; // 40-99
  defense: number; // 40-99
  midfield: number; // 40-99
  keyPlayers: string[];
}

export interface MatchStats {
  possessionA: number;
  possessionB: number;
  shotsA: number;
  shotsB: number;
  shotsOnTargetA: number;
  shotsOnTargetB: number;
  foulsA: number;
  foulsB: number;
  cornersA: number;
  cornersB: number;
  passesA: number;
  passesB: number;
}

export interface GoalEvent {
  minute: number;
  scorer: string;
  teamId: string;
  isPenalty?: boolean;
}

export interface Commentary {
  id: string;
  minute: number;
  text: string;
  type: 'neutral' | 'info' | 'danger' | 'goal' | 'foul' | 'save' | 'whistle';
}

export interface Standing {
  teamId: string;
  teamName: string;
  emoji: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
}

export interface Fixture {
  id: string;
  round: number;
  homeTeamId: string;
  awayTeamId: string;
  homeScore?: number;
  awayScore?: number;
  isPlayed: boolean;
}

export interface Tournament {
  currentRound: number;
  totalRounds: number;
  standings: Standing[];
  fixtures: Fixture[];
  userTeamId: string;
  history: {
    round: number;
    homeScore: number;
    awayScore: number;
    opponentName: string;
    opponentEmoji: string;
    isPlayed: boolean;
  }[];
}

export interface KnockoutMatch {
  id: string;
  stage: 'R16' | 'QUARTER' | 'SEMI' | 'FINAL';
  homeTeamId: string;
  awayTeamId: string;
  homeScore?: number;
  awayScore?: number;
  isPlayed: boolean;
  winnerTeamId?: string;
  // Penalty shootouts representation
  homePenalties?: number;
  awayPenalties?: number;
}

export interface GroupInfo {
  name: string; // e.g. "A", "B", "C", "D", "E", "F"
  teamIds: string[];
}

export interface DelkaTournament {
  userTeamId: string;
  stage: 'GROUPS' | 'R16' | 'QUARTER' | 'SEMI' | 'FINAL' | 'CHAMPION';
  currentRound: number; // 1 to 5 for group matches, or 1 for other stages
  groups: GroupInfo[];
  standings: Standing[];
  fixtures: Fixture[];
  knockoutMatches: KnockoutMatch[];
  winnerTeamId?: string;
}
