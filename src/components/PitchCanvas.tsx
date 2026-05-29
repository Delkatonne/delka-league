import React, { useEffect, useRef, useState } from 'react';
import { Team, MatchStats, GoalEvent, Commentary, Player } from '../types';
import { playWhistle, playKick, playCheer, setCrowdExcitement } from '../utils/audio';
import { generatePlayersForTeam } from '../utils/playerGenerator';
import { Play, Pause, RefreshCw, Volume2, Shield, Zap, Target } from 'lucide-react';

interface PitchCanvasProps {
  userTeam: Team;
  opponentTeam: Team;
  matchDurationSec: number; // e.g. 60 or 120
  onMatchFinished: (homeScore: number, awayScore: number, stats: MatchStats, goals: GoalEvent[]) => void;
  onQuit: () => void;
}

// Fixed dimensions for the pitch simulation
const PITCH_WIDTH = 900;
const PITCH_HEIGHT = 550;
const BALL_RADIUS = 7;
const PLAYER_RADIUS = 14;

export default function PitchCanvas({
  userTeam,
  opponentTeam,
  matchDurationSec,
  onMatchFinished,
  onQuit
}: PitchCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // HUD and state
  const [isPlaying, setIsPlaying] = useState(false);
  const [scoreHome, setScoreHome] = useState(0);
  const [scoreAway, setScoreAway] = useState(0);
  const [matchTime, setMatchTime] = useState(0); // in simulated minutes (0 - 90)
  const [activePlayerId, setActivePlayerId] = useState<string>('');
  const [isGameOver, setIsGameOver] = useState(false);
  const [commentaries, setCommentaries] = useState<Commentary[]>([]);
  const [lastEventMsg, setLastEventMsg] = useState<{ text: string; color: string; duration: number } | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  
  // Match stats
  const [stats, setStats] = useState<MatchStats>({
    possessionA: 50,
    possessionB: 50,
    shotsA: 0,
    shotsB: 0,
    shotsOnTargetA: 0,
    shotsOnTargetB: 0,
    foulsA: 0,
    foulsB: 0,
    cornersA: 0,
    cornersB: 0,
    passesA: 0,
    passesB: 0
  });

  const [goalsList, setGoalsList] = useState<GoalEvent[]>([]);

  // Simulation Refs to bypass re-renders in requestAnimationFrame
  const ballRef = useRef({
    x: PITCH_WIDTH / 2,
    y: PITCH_HEIGHT / 2,
    vx: 0,
    vy: 0,
    ownerId: null as string | null, // current player holding the ball
    lastTouchTeam: 'none' as 'home' | 'away' | 'none',
    airHeight: 0, // for chip shots / crosses
    airVy: 0
  });

  // Mobile virtual joystick & directional controls inputs state
  const mobileInputRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false
  });

  const [joystickPos, setJoystickPos] = useState({ x: 0, y: 0 });
  const [isDraggingJoystick, setIsDraggingJoystick] = useState(false);
  const [isSprintPressed, setIsSprintPressed] = useState(false);
  const joystickRef = useRef<HTMLDivElement>(null);

  const playersHomeRef = useRef<Player[]>([]);
  const playersAwayRef = useRef<Player[]>([]);
  const stateRef = useRef({
    scoreHome: 0,
    scoreAway: 0,
    realTimeElapsedMs: 0,
    possessionCountHome: 0,
    possessionCountAway: 0,
    controlledPlayerId: '' as string,
    isWaitingKickoff: true,
    kickoffTeam: 'home' as 'home' | 'away',
    hoverX: 0,
    hoverY: 0,
    isMouseDown: false
  });

  // Comments auto generator helper
  const addCommentary = (text: string, type: Commentary['type'] = 'neutral') => {
    const currentSimMinute = Math.min(90, Math.floor(stateRef.current.realTimeElapsedMs / (matchDurationSec * 1000) * 90));
    const newComment: Commentary = {
      id: Math.random().toString(),
      minute: currentSimMinute === 0 ? 1 : currentSimMinute,
      text,
      type
    };
    setCommentaries(prev => [newComment, ...prev.slice(0, 40)]);
  };

  // Trigger floating visual alerts ("BUUT", "ARRET", "TACLE")
  const triggerVisualAlert = (text: string, color: string = '#E30613') => {
    setLastEventMsg({ text, color, duration: 90 });
  };

  // Virtual joystick tracking logic
  const handleJoystickStart = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDraggingJoystick(true);
  };

  const handleJoystickMove = (e: MouseEvent | TouchEvent) => {
    if (!isDraggingJoystick || !joystickRef.current) return;
    const rect = joystickRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const maxRadius = 40; // max displacement

    let moveX = dx;
    let moveY = dy;
    if (dist > maxRadius) {
      moveX = (dx / dist) * maxRadius;
      moveY = (dy / dist) * maxRadius;
    }

    setJoystickPos({ x: moveX, y: moveY });

    // Set directions based on normalized offsets
    const threshold = 0.25;
    const normX = moveX / maxRadius;
    const normY = moveY / maxRadius;

    mobileInputRef.current.left = normX < -threshold;
    mobileInputRef.current.right = normX > threshold;
    mobileInputRef.current.up = normY < -threshold;
    mobileInputRef.current.down = normY > threshold;
  };

  const handleJoystickEnd = () => {
    setIsDraggingJoystick(false);
    setJoystickPos({ x: 0, y: 0 });
    mobileInputRef.current.left = false;
    mobileInputRef.current.right = false;
    mobileInputRef.current.up = false;
    mobileInputRef.current.down = false;
  };

  useEffect(() => {
    if (isDraggingJoystick) {
      window.addEventListener('mousemove', handleJoystickMove);
      window.addEventListener('mouseup', handleJoystickEnd);
      window.addEventListener('touchmove', handleJoystickMove, { passive: true });
      window.addEventListener('touchend', handleJoystickEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleJoystickMove);
      window.removeEventListener('mouseup', handleJoystickEnd);
      window.removeEventListener('touchmove', handleJoystickMove);
      window.removeEventListener('touchend', handleJoystickEnd);
    };
  }, [isDraggingJoystick]);

  // Action Triggers
  const handleUserShoot = () => {
    if (!isPlaying || isGameOver) return;
    const homePlayers = playersHomeRef.current;
    const controlled = homePlayers.find(p => p.id === stateRef.current.controlledPlayerId);
    if (!controlled) return;

    const ball = ballRef.current;
    const hasBall = ball.ownerId === controlled.id;

    if (hasBall) {
      const tgX = PITCH_WIDTH - 20;
      const tgY = PITCH_HEIGHT / 2 + (Math.random() * 80 - 40);
      
      const dx = tgX - controlled.x;
      const dy = tgY - controlled.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      ball.ownerId = null;
      const shotSpeed = 19 + Math.random() * 4;
      ball.vx = (dx / dist) * shotSpeed;
      ball.vy = (dy / dist) * shotSpeed;
      ball.lastTouchTeam = 'home';
      
      playKick();
      addCommentary(`FRAPPE PUISSANTE de ${controlled.name} à l'entrée de la surface !`, 'danger');
      setStats(prev => ({ ...prev, shotsA: prev.shotsA + 1 }));
      stateRef.current.isWaitingKickoff = false;
    } else {
      triggerVisualAlert("Frappe manquée - Pas de ballon", "#7F1D1D");
    }
  };

  const selectNearestPlayer = () => {
    const homePlayers = playersHomeRef.current;
    const b = ballRef.current;
    let closestTm = homePlayers[0];
    let minDist = 99999;
    
    homePlayers.forEach(p => {
      const d = Math.sqrt((p.x - b.x) ** 2 + (p.y - b.y) ** 2);
      if (d < minDist) {
        minDist = d;
        closestTm = p;
      }
    });

    stateRef.current.controlledPlayerId = closestTm.id;
    setActivePlayerId(closestTm.id);
    triggerVisualAlert(`Contrôle : ${closestTm.name}`, '#1E3A8A');
  };

  const handleUserPass = () => {
    if (!isPlaying || isGameOver) return;
    const homePlayers = playersHomeRef.current;
    const controlled = homePlayers.find(p => p.id === stateRef.current.controlledPlayerId);
    if (!controlled) return;

    const ball = ballRef.current;
    const hasBall = ball.ownerId === controlled.id;

    if (hasBall) {
      const teammates = homePlayers.filter(p => p.id !== controlled.id);
      let bestRecipient = teammates[0];
      let maxScore = -99999;
      
      teammates.forEach(tm => {
        const dx = tm.x - controlled.x;
        const dy = tm.y - controlled.y;
        const score = dx + (tm.role === 'FWD' ? 100 : 0);
        if (score > maxScore) {
          maxScore = score;
          bestRecipient = tm;
        }
      });

      const dx = bestRecipient.x - controlled.x;
      const dy = bestRecipient.y - controlled.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      ball.ownerId = null;
      ball.vx = (dx / dist) * 16;
      ball.vy = (dy / dist) * 16;
      ball.lastTouchTeam = 'home';
      
      playKick();
      addCommentary(`Passe millimétrée de ${controlled.name} vers ${bestRecipient.name}.`, 'neutral');
      setStats(prev => ({ ...prev, passesA: prev.passesA + 1 }));
      stateRef.current.isWaitingKickoff = false;
    } else {
      selectNearestPlayer();
    }
  };

  const handleUserLongPass = () => {
    if (!isPlaying || isGameOver) return;
    const homePlayers = playersHomeRef.current;
    const controlled = homePlayers.find(p => p.id === stateRef.current.controlledPlayerId);
    if (!controlled) return;

    const ball = ballRef.current;
    const hasBall = ball.ownerId === controlled.id;

    if (hasBall) {
      const teammates = homePlayers.filter(p => p.id !== controlled.id);
      let bestRecipient = teammates[0];
      let maxScore = -99999;
      
      teammates.forEach(tm => {
        const dx = tm.x - controlled.x;
        const dy = tm.y - controlled.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const score = dist + (tm.role === 'FWD' ? 80 : 0);
        if (score > maxScore) {
          maxScore = score;
          bestRecipient = tm;
        }
      });

      const dx = bestRecipient.x - controlled.x;
      const dy = bestRecipient.y - controlled.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      ball.ownerId = null;
      ball.vx = (dx / dist) * 14;
      ball.vy = (dy / dist) * 14;
      ball.airHeight = 3;
      ball.airVy = 11; // lift impulse
      ball.lastTouchTeam = 'home';

      playKick();
      addCommentary(`Superbe longue passe lobée de ${controlled.name} vers ${bestRecipient.name} !`, 'neutral');
      setStats(prev => ({ ...prev, passesA: prev.passesA + 1 }));
      stateRef.current.isWaitingKickoff = false;
      triggerVisualAlert('LONGUE PASSE LOBÉE', '#0D9488');
    } else {
      triggerVisualAlert("Pas de ballon - Passe impossible", "#7F1D1D");
    }
  };

  const handleUserTackle = () => {
    if (!isPlaying || isGameOver) return;
    const homePlayers = playersHomeRef.current;
    const controlled = homePlayers.find(p => p.id === stateRef.current.controlledPlayerId);
    if (!controlled) return;

    const ball = ballRef.current;
    const awayPlayers = playersAwayRef.current;

    const dx = ball.x - controlled.x;
    const dy = ball.y - controlled.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    controlled.vx += (dx / dist) * 7.5;
    controlled.vy += (dy / dist) * 7.5;
    
    triggerVisualAlert('TAC-LÉ GLISSÉ !', '#EF4444');
    addCommentary(`${controlled.name} tente un tacle glissé désespéré !`, 'info');

    if (ball.ownerId && ball.ownerId.startsWith('away')) {
      const owner = awayPlayers.find(p => p.id === ball.ownerId);
      if (owner) {
        const distToOwner = Math.sqrt((controlled.x - owner.x) ** 2 + (controlled.y - owner.y) ** 2);
        if (distToOwner < 40) {
          const stealSuccess = Math.random() < 0.65 + (controlled.defense / 200);
          if (stealSuccess) {
            ball.ownerId = controlled.id;
            ball.vx = controlled.vx;
            ball.vy = controlled.vy;
            ball.lastTouchTeam = 'home';
            triggerVisualAlert('SUPERBE TACLE !', '#10B981');
            addCommentary(`${controlled.name} intercepte le ballon proprement avec un tacle !`, 'save');
          } else {
            const isFoul = Math.random() < 0.35 - (controlled.defense / 300);
            if (isFoul) {
              triggerVisualAlert('FAUTE COMMISE !', '#DA291C');
              addCommentary(`Faute de ${controlled.name} après un tacle en retard !`, 'danger');
              setStats(prev => ({ ...prev, foulsA: prev.foulsA + 1 }));
              ball.ownerId = null;
              ball.vx = 0;
              ball.vy = 0;
            }
          }
        }
      }
    }
  };

  const handleUserPressing = () => {
    if (!isPlaying || isGameOver) return;
    const homePlayers = playersHomeRef.current;
    const ball = ballRef.current;
    let closestTm = homePlayers[0];
    let minDist = 99999;
    
    homePlayers.forEach(p => {
      if (p.role === 'GK') return;
      const d = Math.sqrt((p.x - ball.x) ** 2 + (p.y - ball.y) ** 2);
      if (d < minDist) {
        minDist = d;
        closestTm = p;
      }
    });

    stateRef.current.controlledPlayerId = closestTm.id;
    setActivePlayerId(closestTm.id);

    const dx = ball.x - closestTm.x;
    const dy = ball.y - closestTm.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > 5) {
      closestTm.vx += (dx / dist) * 5.0;
      closestTm.vy += (dy / dist) * 5.0;
    }

    triggerVisualAlert('PRESSING COLLECTIF', '#F59E0B');
    addCommentary(`Pressing immédiat imposé par ${closestTm.name} sur le porteur du ballon !`, 'info');
  };

  // Create starting squads for 6 vs 6 inside 900x550 pitch
  const initSquad = (isHome: boolean, team: Team): Player[] => {
    return generatePlayersForTeam(team, isHome, PITCH_WIDTH, PITCH_HEIGHT);
  };

  // Reset positions for Center Field Kickoff
  const resetAfterGoal = (winningTeamSide: 'home' | 'away') => {
    stateRef.current.isWaitingKickoff = true;
    stateRef.current.kickoffTeam = winningTeamSide === 'home' ? 'away' : 'home';
    
    // Position home players
    playersHomeRef.current = initSquad(true, userTeam);
    playersAwayRef.current = initSquad(false, opponentTeam);
    
    // Place ball
    const ball = ballRef.current;
    ball.x = PITCH_WIDTH / 2;
    ball.y = PITCH_HEIGHT / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.ownerId = null;
    ball.airHeight = 0;
    ball.airVy = 0;

    // Set controlled player to user's forward striker (index 5)
    stateRef.current.controlledPlayerId = 'home_5';
    setActivePlayerId('home_5');
  };

  // Keyboard and Input Events
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isPlaying || isGameOver) return;
      const key = e.key.toLowerCase();
      
      // Movements
      if (key === 'arrowup' || key === 'z' || key === 'w') {
        mobileInputRef.current.up = true;
      }
      if (key === 'arrowdown' || key === 's') {
        mobileInputRef.current.down = true;
      }
      if (key === 'arrowleft' || key === 'q' || key === 'a') {
        mobileInputRef.current.left = true;
      }
      if (key === 'arrowright' || key === 'd') {
        mobileInputRef.current.right = true;
      }
      if (e.key === 'Shift') {
        mobileInputRef.current.sprint = true;
        setIsSprintPressed(true);
      }

      // Actions
      if (key === 'p') {
        e.preventDefault();
        handleUserPass();
      } else if (key === 't') {
        e.preventDefault();
        handleUserShoot();
      } else if (key === 'l') {
        e.preventDefault();
        handleUserLongPass();
      } else if (e.key === ' ') {
        e.preventDefault();
        handleUserTackle();
      } else if (key === 'e') {
        e.preventDefault();
        handleUserPressing();
      } else if (key === 'tab') {
        e.preventDefault();
        selectNearestPlayer();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'arrowup' || key === 'z' || key === 'w') {
        mobileInputRef.current.up = false;
      }
      if (key === 'arrowdown' || key === 's') {
        mobileInputRef.current.down = false;
      }
      if (key === 'arrowleft' || key === 'q' || key === 'a') {
        mobileInputRef.current.left = false;
      }
      if (key === 'arrowright' || key === 'd') {
        mobileInputRef.current.right = false;
      }
      if (e.key === 'Shift') {
        mobileInputRef.current.sprint = false;
        setIsSprintPressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isPlaying, isGameOver]);

  // Handle Mouse Clicks for direct positioning + tactical instruction
  const handlePitchClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isPlaying || isGameOver || !canvasRef.current) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * PITCH_WIDTH;
    const clickY = ((e.clientY - rect.top) / rect.height) * PITCH_HEIGHT;

    const homePlayers = playersHomeRef.current;
    const controlled = homePlayers.find(p => p.id === stateRef.current.controlledPlayerId);
    if (!controlled) return;

    const ball = ballRef.current;
    const hasBall = ball.ownerId === controlled.id;

    if (hasBall) {
      // Direct pass or shot to clicked spot
      const dx = clickX - controlled.x;
      const dy = clickY - controlled.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      ball.ownerId = null;
      // If click is deep in enemy half near goal, treat as shoot!
      const isNearEnemyGoal = clickX > PITCH_WIDTH * 0.75;
      
      const kickSpeed = isNearEnemyGoal ? 19 + Math.random() * 3 : 13;
      ball.vx = (dx / dist) * kickSpeed;
      ball.vy = (dy / dist) * kickSpeed;
      ball.lastTouchTeam = 'home';
      
      playKick();
      stateRef.current.isWaitingKickoff = false;

      if (isNearEnemyGoal) {
        addCommentary(`Tir en cloche de ${controlled.name} vers le but !`, 'danger');
        setStats(prev => ({ ...prev, shotsA: prev.shotsA + 1 }));
      } else {
        addCommentary(`Passe ordonnée de ${controlled.name} vers l'espace vide.`, 'neutral');
        setStats(prev => ({ ...prev, passesA: prev.passesA + 1 }));
      }
    } else {
      // Move controlled player towards target clicked
      controlled.targetX = clickX;
      controlled.targetY = clickY;
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    stateRef.current.hoverX = ((e.clientX - rect.left) / rect.width) * PITCH_WIDTH;
    stateRef.current.hoverY = ((e.clientY - rect.top) / rect.height) * PITCH_HEIGHT;
  };

  // Main game physics update loop
  useEffect(() => {
    // Initial squads setup
    playersHomeRef.current = initSquad(true, userTeam);
    playersAwayRef.current = initSquad(false, opponentTeam);
    stateRef.current.controlledPlayerId = 'home_5';
    setActivePlayerId('home_5');

    addCommentary(`Coup d'envoi imminent ! ${userTeam.emoji} ${userTeam.name} contre ${opponentTeam.emoji} ${opponentTeam.name}`, 'whistle');
    playWhistle('double');

    let animationId: number;
    let lastTime = performance.now();

    const loop = (nowTime: number) => {
      const dt = (nowTime - lastTime) / 1000;
      lastTime = nowTime;

      if (isPlaying && !isGameOver) {
        // Increment times
        stateRef.current.realTimeElapsedMs += dt * 1000;
        const totalSimulatedMin = Math.min(90, Math.floor((stateRef.current.realTimeElapsedMs / (matchDurationSec * 1000)) * 90));
        setMatchTime(totalSimulatedMin);

        // Check for Game Over
        if (stateRef.current.realTimeElapsedMs >= matchDurationSec * 1000) {
          setIsPlaying(false);
          setIsGameOver(true);
          playWhistle('long');
          addCommentary(`Coup de sifflet final ! Match terminé. Score : ${stateRef.current.scoreHome} - ${stateRef.current.scoreAway}`, 'whistle');
          
          // Emit completed match data
          onMatchFinished(
            stateRef.current.scoreHome, 
            stateRef.current.scoreAway, 
            {
              ...stats,
              possessionA: Math.round((stateRef.current.possessionCountHome / (stateRef.current.possessionCountHome + stateRef.current.possessionCountAway || 1)) * 100),
              possessionB: Math.round((stateRef.current.possessionCountAway / (stateRef.current.possessionCountHome + stateRef.current.possessionCountAway || 1)) * 100)
            },
            goalsList
          );
          return;
        }

        // Half-Time alert
        if (totalSimulatedMin === 45 && commentaries.every(c => c.minute !== 45)) {
          playWhistle('double');
          addCommentary(`Mi-temps ! Les deux équipes regagnent les vestiaires.`, 'whistle');
          triggerVisualAlert('ACCÈS MI-TEMPS', '#1160AA');
        }

        updatePhysics();
      }

      renderPitch();
      if (lastEventMsg) {
        setLastEventMsg(prev => {
          if (!prev) return null;
          if (prev.duration <= 1) return null;
          return { ...prev, duration: prev.duration - 1 };
        });
      }

      animationId = requestAnimationFrame(loop);
    };

    const updatePhysics = () => {
      const ball = ballRef.current;
      const home = playersHomeRef.current;
      const away = playersAwayRef.current;
      const ctrlId = stateRef.current.controlledPlayerId;

      // 1. UPDATE POSSESSIONS TRACKER
      if (ball.ownerId) {
        if (ball.ownerId.startsWith('home')) {
          stateRef.current.possessionCountHome++;
        } else {
          stateRef.current.possessionCountAway++;
        }
      }

      // 2. BALL PHYSICS
      if (ball.ownerId) {
        // Attached to owner
        const owner = [...home, ...away].find(p => p.id === ball.ownerId);
        if (owner) {
          // Keep ball slightly in front of player running direction
          const faceX = owner.vx !== 0 ? Math.sign(owner.vx) : 1;
          ball.x = owner.x + faceX * 12;
          ball.y = owner.y;
          ball.vx = owner.vx;
          ball.vy = owner.vy;
          // While owned, reset air heights
          ball.airHeight = 0;
          ball.airVy = 0;
        }
      } else {
        // Free physical ball
        ball.x += ball.vx;
        ball.y += ball.vy;

        // Friction slow down
        ball.vx *= 0.985;
        ball.vy *= 0.985;

        // Vertical air physics (gravitational deceleration & bounce)
        if (ball.airHeight > 0 || ball.airVy !== 0) {
          ball.airHeight += ball.airVy;
          ball.airVy -= 0.55; // simple gravity simulation
          if (ball.airHeight <= 0) {
            ball.airHeight = 0;
            ball.airVy = 0;
            // Dampen speed when landing
            ball.vx *= 0.82;
            ball.vy *= 0.82;
          }
        }

        // Pitch Boundaries bounce
        if (ball.y < 30 || ball.y > PITCH_HEIGHT - 30) {
          ball.vy = -ball.vy * 0.7;
          ball.y = ball.y < 30 ? 30 : PITCH_HEIGHT - 30;
        }

        // Goalpost bounce or GOAL detection
        // Red Goalpost constraints (Right: x = PITCH_WIDTH, Goal y is 220 to 330)
        const GOAL_TOP = PITCH_HEIGHT / 2 - 58;
        const GOAL_BOTTOM = PITCH_HEIGHT / 2 + 58;

        if (ball.x <= 20) {
          // Left Goal Area
          if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) {
            // GOAL FOR AWAY (Opponent goal)!
            stateRef.current.scoreAway++;
            setScoreAway(stateRef.current.scoreAway);
            triggerVisualAlert(`BUT POUR ${opponentTeam.shortName} !`, opponentTeam.primaryColor);
            
            // Stats-weighted random selection for scorer on active roster
            const scorers = away.filter(p => p.role !== 'GK');
            let totalTir = scorers.reduce((sumVal, p) => sumVal + p.tir, 0);
            let rand = Math.random() * totalTir;
            let chosenScorer = scorers[0]?.name || 'Attaquant';
            let currentSum = 0;
            for (let i = 0; i < scorers.length; i++) {
              currentSum += scorers[i].tir;
              if (rand <= currentSum) {
                chosenScorer = scorers[i].name;
                break;
              }
            }

            setGoalsList(prev => [...prev, {
              minute: Math.floor((stateRef.current.realTimeElapsedMs / (matchDurationSec * 1000)) * 90) || 1,
              scorer: chosenScorer,
              teamId: opponentTeam.id
            }]);
            playCheer();
            playWhistle('long');
            resetAfterGoal('away');
            return;
          } else {
            // Remove rebound
            ball.vx = -ball.vx * 0.7;
            ball.x = 20;
          }
        }

        if (ball.x >= PITCH_WIDTH - 20) {
          // Right Goal Area
          if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) {
            // GOAL FOR HOME (User Goal)!
            stateRef.current.scoreHome++;
            setScoreHome(stateRef.current.scoreHome);
            triggerVisualAlert(`BUUUUT POUR ${userTeam.shortName} !!!`, userTeam.primaryColor);
            
            // Stats-weighted random selection for scorer on active roster
            const scorers = home.filter(p => p.role !== 'GK');
            let totalTir = scorers.reduce((sumVal, p) => sumVal + p.tir, 0);
            let rand = Math.random() * totalTir;
            let chosenScorer = scorers[0]?.name || 'Attaquant';
            let currentSum = 0;
            for (let i = 0; i < scorers.length; i++) {
              currentSum += scorers[i].tir;
              if (rand <= currentSum) {
                chosenScorer = scorers[i].name;
                break;
              }
            }

            setGoalsList(prev => [...prev, {
              minute: Math.floor((stateRef.current.realTimeElapsedMs / (matchDurationSec * 1000)) * 90) || 1,
              scorer: chosenScorer,
              teamId: userTeam.id
            }]);
            playCheer();
            playWhistle('long');
            resetAfterGoal('home');
            return;
          } else {
            ball.vx = -ball.vx * 0.7;
            ball.x = PITCH_WIDTH - 20;
          }
        }
      }

      // 3. HOME PLAYERS BEHAVIOR (USER TEAM)
      home.forEach(p => {
        // Goalkeeper behavior
        if (p.role === 'GK') {
          // Always stay in goal box, track ball Y position
          p.targetY = Math.max(PITCH_HEIGHT / 2 - 60, Math.min(PITCH_HEIGHT / 2 + 60, ball.y));
          p.targetX = 45;
          
          // Clear ball instantly if within radius
          const distToBall = Math.sqrt((p.x - ball.x) ** 2 + (p.y - ball.y) ** 2);
          if (distToBall < PLAYER_RADIUS + BALL_RADIUS + 4 && ball.ownerId === null) {
            // Clear to midfield
            ball.vx = 14 + Math.random() * 5;
            ball.vy = (Math.random() - 0.5) * 12;
            playKick();
            triggerVisualAlert('PARADE DE MAIGNAN', '#1160AA');
            addCommentary(`Arrêt déterminant du gardien ${p.name} !`, 'save');
          }
        } else {
          // Field Player
          if (p.id === ctrlId) {
            // Under active user guidance!
            const mIn = mobileInputRef.current;
            let dirX = 0;
            let dirY = 0;
            if (mIn.up) dirY = -1;
            if (mIn.down) dirY = 1;
            if (mIn.left) dirX = -1;
            if (mIn.right) dirX = 1;

            if (dirX !== 0 || dirY !== 0) {
              const len = Math.sqrt(dirX * dirX + dirY * dirY);
              const sprintFactor = mIn.sprint ? 1.55 : 1.0;
              p.vx = (dirX / len) * p.speed * sprintFactor;
              p.vy = (dirY / len) * p.speed * sprintFactor;
              
              // Clear click destination when joystick/keyboard arrows are active
              p.targetX = undefined;
              p.targetY = undefined;
            } else if (p.targetX !== undefined && p.targetY !== undefined) {
              const dx = p.targetX - p.x;
              const dy = p.targetY - p.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist > 8) {
                p.vx = (dx / dist) * p.speed;
                p.vy = (dy / dist) * p.speed;
              } else {
                p.vx = 0;
                p.vy = 0;
                p.targetX = undefined;
                p.targetY = undefined;
              }
            } else {
              // Drift with natural steering towards ball location to intercept
              const dx = ball.x - p.x;
              const dy = ball.y - p.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist > 40) {
                p.vx = (dx / dist) * p.speed * 0.72;
                p.vy = (dy / dist) * p.speed * 0.72;
              } else {
                p.vx *= 0.8;
                p.vy *= 0.8;
              }
            }
          } else {
            // Coach-guided Teammates AI: Run to space or find tactical alignment
            const distToBall = Math.sqrt((p.x - ball.x) ** 2 + (p.y - ball.y) ** 2);
            if (ball.ownerId?.startsWith('away') || ball.ownerId === null) {
              // Ball in opposition hand or free: defend/intercept
              const destX = ball.x - 30;
              const destY = p.role === 'DEF' ? p.y : ball.y;
              const dx = destX - p.x;
              const dy = destY - p.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist > 10) {
                p.vx = (dx / dist) * p.speed * 0.85;
                p.vy = (dy / dist) * p.speed * 0.85;
              }
            } else {
              // We have possession, support striker/run forward!
              const targetRunX = Math.min(PITCH_WIDTH - 120, p.x + 80);
              const dx = targetRunX - p.x;
              p.vx = dx > 10 ? p.speed : 0;
              p.vy = (ball.y - p.y) * 0.05; // soft adjustment
            }
          }
        }

        // Apply velocities & boundaries
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.92;
        p.vy *= 0.92;
        
        keepInBounds(p);

        // Check contact with ball
        const distToBall = Math.sqrt((p.x - ball.x) ** 2 + (p.y - ball.y) ** 2);
        if (distToBall < PLAYER_RADIUS + BALL_RADIUS && ball.ownerId === null && ball.airHeight < 15) {
          ball.ownerId = p.id;
          ball.lastTouchTeam = 'home';
          stateRef.current.controlledPlayerId = p.id; // Switch cursor to whoever grabs ball
          setActivePlayerId(p.id);
        }
      });

      // 4. OPPONENT PLAYERS BEHAVIOR (AI TEAM B)
      away.forEach(p => {
        if (p.role === 'GK') {
          p.targetY = Math.max(PITCH_HEIGHT / 2 - 60, Math.min(PITCH_HEIGHT / 2 + 60, ball.y));
          p.targetX = PITCH_WIDTH - 45;
          const distToBall = Math.sqrt((p.x - ball.x) ** 2 + (p.y - ball.y) ** 2);
          if (distToBall < PLAYER_RADIUS + BALL_RADIUS + 4 && ball.ownerId === null) {
            // AI GK clear away
            ball.vx = -(14 + Math.random() * 5);
            ball.vy = (Math.random() - 0.5) * 12;
            playKick();
            triggerVisualAlert('PARADE GARDIEN AI', '#DA291C');
            addCommentary(`Magnifique réflexe du gardien adverse !`, 'save');
          }
        } else {
          // AI Outfielders
          const distToBall = Math.sqrt((p.x - ball.x) ** 2 + (p.y - ball.y) ** 2);
          const hasBall = ball.ownerId === p.id;

          if (hasBall) {
            // Smart Attack AI! Attacking Left Goal (at x = 20, y = PITCH_HEIGHT / 2)
            const targetX = 20;
            const targetY = PITCH_HEIGHT / 2;
            
            const isInShootingZone = p.x < 360 && Math.abs(p.y - PITCH_HEIGHT / 2) < 160;
            const shootProbability = p.role === 'FWD' ? 0.05 : p.role === 'MID' ? 0.03 : 0.01;
            
            if (isInShootingZone && (Math.random() < shootProbability || p.x < 180)) {
              // SHOOT DECISION
              ball.ownerId = null;
              
              // Shot speed scaled by player's power/tir stat
              const shotSpeed = p.power * 1.1 + Math.random() * 2;
              
              // Error decreases as precision increases
              const errorMagnitude = Math.max(0, 105 - p.precision) * 0.9;
              const goalTargetY = (PITCH_HEIGHT / 2) + ((Math.random() - 0.5) * errorMagnitude);
              
              const angleDx = 20 - p.x;
              const angleDy = goalTargetY - p.y;
              const ad = Math.sqrt(angleDx * angleDx + angleDy * angleDy);
              
              ball.vx = (angleDx / ad) * shotSpeed;
              ball.vy = (angleDy / ad) * shotSpeed;
              ball.lastTouchTeam = 'away';
              playKick();
              addCommentary(`Frappe puissante de ${p.name} (${opponentTeam.shortName}) !`, 'danger');
              setStats(prev => ({ ...prev, shotsB: prev.shotsB + 1 }));
            }
            else {
              // PASSING DECISION  
              const teammates = away.filter(tm => tm.id !== p.id && tm.role !== 'GK');
              let bestRecipient = null;
              let bestScore = -999999;
              
              teammates.forEach(tm => {
                // Opponents attack Left (decreasing X indicates forward progression)
                const forwardProgress = p.x - tm.x; 
                const distToTm = Math.sqrt((tm.x - p.x) ** 2 + (tm.y - p.y) ** 2);
                
                if (distToTm < 65 || distToTm > 320) return; // avoid pass targets too close or too far
                
                // Penalize class index if marked by home player
                let markScore = 0;
                home.filter(h => h.role !== 'GK').forEach(h => {
                  const distToH = Math.sqrt((tm.x - h.x) ** 2 + (tm.y - h.y) ** 2);
                  if (distToH < 75) {
                    markScore -= (75 - distToH);
                  }
                });
                
                const score = forwardProgress * 1.8 + markScore + (p.passe * 0.4);
                if (score > bestScore) {
                  bestScore = score;
                  bestRecipient = tm;
                }
              });
              
              let nearestUserDist = 9999;
              home.forEach(h => {
                const distToH = Math.sqrt((p.x - h.x) ** 2 + (p.y - h.y) ** 2);
                if (distToH < nearestUserDist) nearestUserDist = distToH;
              });
              
              const passProbability = nearestUserDist < 70 ? (p.passe / 1600) + 0.05 : (p.passe / 3000) + 0.01;
              
              if (bestRecipient && Math.random() < passProbability) {
                const recipient = bestRecipient;
                const passDx = recipient.x - p.x;
                const passDy = recipient.y - p.y;
                const passDist = Math.sqrt(passDx * passDx + passDy * passDy);
                
                ball.ownerId = null;
                const passSpeed = 10 + (p.passe / 20);
                ball.vx = (passDx / passDist) * passSpeed;
                ball.vy = (passDy / passDist) * passSpeed;
                ball.lastTouchTeam = 'away';
                playKick();
                addCommentary(`Passe précise réalisée par ${p.name} de ${opponentTeam.shortName}.`, 'neutral');
                setStats(prev => ({ ...prev, passesB: prev.passesB + 1 }));
              }
              else {
                // DRIBBLING / ADVANCING
                let nextTargetX = targetX;
                let nextTargetY = targetY;
                
                let closestDefender = null;
                let minDefDist = 9999;
                home.filter(h => h.role !== 'GK').forEach(h => {
                  const d = Math.sqrt((p.x - h.x) ** 2 + (p.y - h.y) ** 2);
                  if (d < minDefDist) {
                    minDefDist = d;
                    closestDefender = h;
                  }
                });
                
                if (closestDefender && minDefDist < 80) {
                  const def = closestDefender;
                  const steerY = p.y > def.y ? 35 : -35;
                  nextTargetY = Math.max(50, Math.min(PITCH_HEIGHT - 50, p.y + steerY));
                  nextTargetX = p.x - 20; 
                }
                
                const dx = nextTargetX - p.x;
                const dy = nextTargetY - p.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                p.vx = (dx / dist) * p.speed;
                p.vy = (dy / dist) * p.speed;
              }
            }
          } else {
            // DEFENSIVE OR INTERCEPT AIWORK
            const userHasBall = ball.ownerId && ball.ownerId.startsWith('home');
            
            if (userHasBall) {
              const userOwner = home.find(h => h.id === ball.ownerId);
              if (userOwner) {
                const distToOwner = Math.sqrt((p.x - userOwner.x) ** 2 + (p.y - userOwner.y) ** 2);
                
                let isClosest = true;
                away.filter(a => a.id !== p.id && a.role !== 'GK').forEach(a => {
                  const otherDist = Math.sqrt((a.x - userOwner.x) ** 2 + (a.y - userOwner.y) ** 2);
                  if (otherDist < distToOwner) isClosest = false;
                });
                
                if (isClosest || p.role === 'DEF' || distToOwner < 130) {
                  const dx = userOwner.x - p.x;
                  const dy = userOwner.y - p.y;
                  const d = Math.sqrt(dx * dx + dy * dy);
                  p.vx = (dx / d) * p.speed * 0.95;
                  p.vy = (dy / d) * p.speed * 0.95;
                } else {
                  // Keep defensive screen alignment
                  const defX = Math.min(PITCH_WIDTH - 120, ball.x + (p.role === 'DEF' ? 140 : 70));
                  const defY = p.role === 'DEF' ? p.y : ball.y * 0.6 + p.y * 0.4;
                  const dx = defX - p.x;
                  const dy = defY - p.y;
                  const d = Math.sqrt(dx * dx + dy * dy);
                  p.vx = (dx / d) * p.speed * 0.75;
                  p.vy = (dy / d) * p.speed * 0.75;
                }
              }
            } else {
              // Free Ball - sprint to get it!
              const dx = ball.x - p.x;
              const dy = ball.y - p.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              p.vx = (dx / dist) * p.speed * 1.0;
              p.vy = (dy / dist) * p.speed * 1.0;
            }
          }
        }

        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.92;
        p.vy *= 0.92;

        keepInBounds(p);

        // Check contact with ball
        const distToBall = Math.sqrt((p.x - ball.x) ** 2 + (p.y - ball.y) ** 2);
        if (distToBall < PLAYER_RADIUS + BALL_RADIUS && ball.ownerId === null && ball.airHeight < 15) {
          ball.ownerId = p.id;
          ball.lastTouchTeam = 'away';
        }
      });

      // 5. COLLISION DETECTION / TACKLES BETWEEN HOME & AWAY
      home.forEach(ph => {
        away.forEach(pa => {
          const d = Math.sqrt((ph.x - pa.x) ** 2 + (ph.y - pa.y) ** 2);
          if (d < PLAYER_RADIUS * 2) {
            // Push apart slightly to avoid clipping
            const pushX = (ph.x - pa.x) / d;
            const pushY = (ph.y - pa.y) / d;
            ph.x += pushX * 2;
            ph.y += pushY * 2;
            pa.x -= pushX * 2;
            pa.y -= pushY * 2;

            // Handle tackle logic if one holds the ball
            if (ball.ownerId === ph.id && Math.random() < 0.08) {
              ball.ownerId = pa.id; // tackle successful by AI
              triggerVisualAlert('BALLON RÉCUPÉRÉ (ADVERSAIRE)', '#FFA500');
              addCommentary(`Tacle glissé propre de ${pa.name} ! Ballon subtilisé.`, 'foul');
            } else if (ball.ownerId === pa.id && Math.random() < 0.12) {
              ball.ownerId = ph.id; // tackle successful by user
              triggerVisualAlert('SUPERBE TACLE !', '#00ff00');
              addCommentary(`Quelle interception magnifique de ${ph.name} !`, 'neutral');
            }
          }
        });
      });
    };

    const keepInBounds = (p: Player) => {
      p.x = Math.max(25, Math.min(PITCH_WIDTH - 25, p.x));
      p.y = Math.max(35, Math.min(PITCH_HEIGHT - 35, p.y));
    };

    const renderPitch = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Draw shiny grass field
      ctx.fillStyle = '#228B22'; // Forest Green
      ctx.fillRect(0, 0, PITCH_WIDTH, PITCH_HEIGHT);

      // Grass stripes
      ctx.fillStyle = '#1E7B1E';
      for (let i = 0; i < PITCH_WIDTH; i += 90) {
        if (Math.floor(i / 90) % 2 === 0) {
          ctx.fillRect(i, 0, 90, PITCH_HEIGHT);
        }
      }

      // Grid/Boundaries lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 4;
      
      // Pitch lines
      ctx.strokeRect(20, 20, PITCH_WIDTH - 40, PITCH_HEIGHT - 40);

      // Center Line
      ctx.beginPath();
      ctx.moveTo(PITCH_WIDTH / 2, 20);
      ctx.lineTo(PITCH_WIDTH / 2, PITCH_HEIGHT - 20);
      ctx.stroke();

      // Center Circle
      ctx.beginPath();
      ctx.arc(PITCH_WIDTH / 2, PITCH_HEIGHT / 2, 80, 0, Math.PI * 2);
      ctx.stroke();

      // Center spot
      ctx.beginPath();
      ctx.arc(PITCH_WIDTH / 2, PITCH_HEIGHT / 2, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'white';
      ctx.fill();

      // Penalty Boxes
      const boxW = 120;
      const boxH = 260;
      // Left penalty box
      ctx.strokeRect(20, PITCH_HEIGHT / 2 - boxH / 2, boxW, boxH);
      // Right penalty box
      ctx.strokeRect(PITCH_WIDTH - 20 - boxW, PITCH_HEIGHT / 2 - boxH / 2, boxW, boxH);

      // Goal Nets representation
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      // Left Goal Net Outline
      ctx.strokeRect(5, PITCH_HEIGHT / 2 - 60, 15, 120);
      // Right Goal Net Outline
      ctx.strokeRect(PITCH_WIDTH - 20, PITCH_HEIGHT / 2 - 60, 15, 120);

      // Draw Home Players (User)
      playersHomeRef.current.forEach(p => {
        const isControlled = p.id === stateRef.current.controlledPlayerId;
        
        if (isControlled) {
          // Draw targeting line or guide connection
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(stateRef.current.hoverX, stateRef.current.hoverY);
          ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)'; // Sleek cyan pointer guides
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
          
          // Outer cyan selection glow to represent PES cursor focus
          ctx.beginPath();
          ctx.arc(p.x, p.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // PES iconic inverted active cursor above the player's head
          const cursorY = p.y - 35;
          ctx.beginPath();
          ctx.moveTo(p.x - 9, cursorY);
          ctx.lineTo(p.x + 9, cursorY);
          ctx.lineTo(p.x, cursorY + 11);
          ctx.closePath();
          ctx.fillStyle = '#10b981'; // Vibrant green active player cursor
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }

        // Draw Player Shadow (Top-Down depth)
        ctx.beginPath();
        ctx.arc(p.x, p.y + 4, PLAYER_RADIUS * 0.95, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fill();

        // Sleeve Circles (making a real jersey silhouette)
        ctx.beginPath();
        ctx.arc(p.x - 10, p.y + 2, 5, 0, Math.PI * 2);
        ctx.arc(p.x + 10, p.y + 2, 5, 0, Math.PI * 2);
        ctx.fillStyle = userTeam.primaryColor;
        ctx.fill();
        ctx.strokeStyle = userTeam.secondaryColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Main Player Jersey Body Circle
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = userTeam.primaryColor;
        ctx.fill();
        ctx.strokeStyle = userTeam.secondaryColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Head (Skin & Hair to emphasize male athletic players)
        const skinColors = ['#ffd1b3', '#e8beac', '#d1a384', '#a17a5e'];
        const chosenSkin = skinColors[p.number % skinColors.length];
        ctx.beginPath();
        ctx.arc(p.x, p.y - 4, 7, 0, Math.PI * 2);
        ctx.fillStyle = chosenSkin;
        ctx.fill();

        // Short Crop Male Hair Styles
        ctx.beginPath();
        ctx.arc(p.x, p.y - 6, 7.2, Math.PI, 0); // hair arch on top of the face
        const hairColors = ['#111111', '#2c1e15', '#4d3b32', '#6b5743'];
        ctx.fillStyle = hairColors[p.number % hairColors.length];
        ctx.fill();

        // Draw Jersey Number (at bottom center of jersey)
        ctx.fillStyle = userTeam.textColor;
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.number.toString(), p.x, p.y + 6);

        // Draw name/role tag above
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 9px monospace';
        ctx.shadowColor = 'black';
        ctx.shadowBlur = 4;
        ctx.fillText(`${p.name.toUpperCase()} [${p.role}]`, p.x, p.y - 20);
        ctx.shadowBlur = 0; // reset
      });

      // Draw Away Players (Opponent)
      playersAwayRef.current.forEach(p => {
        // Draw Player Shadow
        ctx.beginPath();
        ctx.arc(p.x, p.y + 4, PLAYER_RADIUS * 0.95, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fill();

        // Sleeves
        ctx.beginPath();
        ctx.arc(p.x - 10, p.y + 2, 5, 0, Math.PI * 2);
        ctx.arc(p.x + 10, p.y + 2, 5, 0, Math.PI * 2);
        ctx.fillStyle = opponentTeam.primaryColor;
        ctx.fill();
        ctx.strokeStyle = opponentTeam.secondaryColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Draw Player Circle (Jersey)
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = opponentTeam.primaryColor;
        ctx.fill();
        ctx.strokeStyle = opponentTeam.secondaryColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Head (Skin & Male Hair)
        const skinColors = ['#ffd1b3', '#e8beac', '#d1a384', '#a17a5e'];
        const chosenSkin = skinColors[(p.number + 2) % skinColors.length];
        ctx.beginPath();
        ctx.arc(p.x, p.y - 4, 7, 0, Math.PI * 2);
        ctx.fillStyle = chosenSkin;
        ctx.fill();

        // Short Hairstyles
        ctx.beginPath();
        ctx.arc(p.x, p.y - 6, 7.2, Math.PI, 0);
        const hairColors = ['#111111', '#2c1e15', '#4d3b32', '#6b5743'];
        ctx.fillStyle = hairColors[p.number % hairColors.length];
        ctx.fill();

        // Draw Number
        ctx.fillStyle = opponentTeam.textColor;
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.number.toString(), p.x, p.y + 6);

        // Label
        ctx.fillStyle = '#ffd1b3';
        ctx.font = 'bold 9px monospace';
        ctx.shadowColor = 'black';
        ctx.shadowBlur = 4;
        ctx.fillText(p.name.toUpperCase(), p.x, p.y - 20);
        ctx.shadowBlur = 0;
      });

      // Draw Football Ball
      const ball = ballRef.current;

      // Ball shadow when flying
      if (ball.airHeight > 0) {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, Math.max(2, BALL_RADIUS - ball.airHeight * 0.12), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fill();
      }

      ctx.beginPath();
      // subtract airHeight from Y to lift it visually into the 3D plane, increase radius with height
      const currentRadius = BALL_RADIUS + (ball.airHeight * 0.18);
      ctx.arc(ball.x, ball.y - ball.airHeight, currentRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Ball patterns
      ctx.beginPath();
      ctx.arc(ball.x, ball.y - ball.airHeight, Math.max(1.5, currentRadius * 0.28), 0, Math.PI * 2);
      ctx.fillStyle = '#000000';
      ctx.fill();
    };

    animationId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationId);
  }, [isPlaying, isGameOver, userTeam, opponentTeam, matchDurationSec]);

  return (
    <div className="flex flex-col xl:flex-row gap-6 p-6 bg-[#05070a] text-white rounded-2xl border border-white/10 shadow-2xl overflow-hidden max-w-7xl mx-auto">
      
      {/* Simulation Area */}
      <div className="flex-1 flex flex-col items-center">
        
        {/* PES 2016 PRO SCOREBOARD & HUD */}
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-4 bg-gradient-to-r from-[#030712] via-[#091024] to-[#030712] border-y-2 border-cyan-500/30 p-3 sm:p-4 mb-4 shadow-[0_0_20px_rgba(6,182,212,0.1)] rounded-xl relative overflow-hidden">
          {/* Neon lights */}
          <div className="absolute top-0 left-0 w-24 h-[2px] bg-cyan-400" />
          <div className="absolute bottom-0 right-0 w-24 h-[2px] bg-emerald-400" />
          
          {/* Home Team */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-center sm:justify-start">
            <span className="text-2xl sm:text-3xl filter drop-shadow-md bg-zinc-950 p-1.5 rounded-lg border border-white/5 shrink-0">{userTeam.emoji}</span>
            <div className="text-center sm:text-left">
              <p className="font-mono font-black text-xs sm:text-sm text-white tracking-wider flex items-center justify-center sm:justify-start gap-1.5">
                <span className="truncate max-w-[120px] sm:max-w-none">{userTeam.name.toUpperCase()}</span>
                <span className="text-[9px] font-bold bg-cyan-500/20 text-cyan-400 px-1 rounded uppercase font-sans leading-none py-0.5 shrink-0">DOM</span>
              </p>
              <div className="flex gap-1.5 items-center justify-center sm:justify-start text-[9px] sm:text-[10px] text-slate-400 font-mono">
                <span>ATK:{userTeam.attack}</span>|<span>MIL:{userTeam.midfield}</span>|<span>DEF:{userTeam.defense}</span>
              </div>
            </div>
          </div>

          {/* Epic Console Match Board Timer Center */}
          <div className="flex flex-col items-center px-4 shrink-0 bg-[#02050e] border border-cyan-500/20 py-2 sm:py-2.5 px-6 rounded-xl shadow-inner relative w-full sm:w-auto">
            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-8 h-1 bg-cyan-400 rounded-b" />
            <div className="font-bold text-[9px] tracking-widest text-[#00e676] mb-0.5 font-mono flex items-center justify-center gap-1 uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00e676] animate-ping inline-block" />
              DIRECT : {matchTime}' / 90'
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-black flex items-center justify-center gap-3 text-white">
              <span className="text-cyan-400 tracking-tighter drop-shadow-[0_0_12px_rgba(6,182,212,0.4)]">{scoreHome}</span>
              <span className="text-zinc-650 animate-pulse text-xl">:</span>
              <span className="text-zinc-300 tracking-tighter">{scoreAway}</span>
            </div>
            <span className="text-[8px] text-zinc-500 font-mono tracking-tighter hidden sm:inline-block">PES 2016 ENGINE</span>
          </div>

          {/* Away Team */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-center sm:justify-end text-right">
            <div className="text-center sm:text-right">
              <p className="font-mono font-black text-xs sm:text-sm text-white tracking-wider flex items-center justify-center sm:justify-end gap-1.5">
                <span className="text-[9px] font-bold bg-red-500/20 text-red-500 px-1 rounded uppercase font-sans leading-none py-0.5 shrink-0">EXT</span>
                <span className="truncate max-w-[120px] sm:max-w-none">{opponentTeam.name.toUpperCase()}</span>
              </p>
              <div className="flex gap-1.5 items-center justify-center sm:justify-end text-[9px] sm:text-[10px] text-slate-400 font-mono">
                <span>ATK:{opponentTeam.attack}</span>|<span>MIL:{opponentTeam.midfield}</span>|<span>DEF:{opponentTeam.defense}</span>
              </div>
            </div>
            <span className="text-2xl sm:text-3xl filter drop-shadow-md bg-zinc-950 p-1.5 rounded-lg border border-white/5 shrink-0">{opponentTeam.emoji}</span>
          </div>

        </div>

        {/* Live Event Float Alert Overlay */}
        <div className="relative w-full">
          {lastEventMsg && (
            <div 
              style={{ backgroundColor: lastEventMsg.color }} 
              className="absolute left-1/2 top-4 transform -translate-x-1/2 z-20 font-mono font-bold text-lg px-6 py-2 rounded-xl shadow-lg border border-white/20 text-white tracking-wider animate-pulse uppercase italic"
            >
              {lastEventMsg.text}
            </div>
          )}

          {/* Canvas Soccer Pitch */}
          <canvas
            ref={canvasRef}
            width={PITCH_WIDTH}
            height={PITCH_HEIGHT}
            onClick={handlePitchClick}
            onMouseMove={handleMouseMove}
            className="w-full h-auto aspect-[900/550] bg-emerald-900 rounded-xl cursor-crosshair border border-white/10 shadow-2xl animate-fade-in"
          />
        </div>

        {/* CONTRÔLEUR EN JEU (PHONE CONTROLLER PANEL) */}
        <div id="mobile-gamepad" className="w-full bg-[#070b19] border border-cyan-500/20 rounded-2xl p-4 mt-5 flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl backdrop-blur-md relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent" />
          
          {/* Section Gauche : Analogique Directionnel */}
          <div className="flex flex-col items-center gap-2 select-none">
            <span className="text-[10px] font-mono font-bold tracking-widest text-cyan-400 flex items-center gap-1.5 uppercase">
              <span className="inline-block w-2-h-2 bg-cyan-400 rounded-full animate-ping" />
              ANALOGIQUE DIRECTIONNEL
            </span>
            
            <div className="relative flex items-center justify-center">
              {/* Outer boundary ring */}
              <div className="absolute -inset-2 bg-gradient-to-tr from-blue-600/10 to-cyan-400/10 rounded-full blur pointer-events-none" />
              
              <div 
                ref={joystickRef}
                onMouseDown={handleJoystickStart}
                onTouchStart={handleJoystickStart}
                className="w-32 h-32 bg-[#0b1022] border-2 border-cyan-850 rounded-full relative flex items-center justify-center cursor-grab active:cursor-grabbing shadow-inner shadow-black select-none touch-none"
              >
                {/* 4 Direction Guide Markers */}
                <div className="absolute top-1.5 text-slate-500 text-[9px] font-mono font-bold tracking-tighter uppercase">HAUT</div>
                <div className="absolute bottom-1.5 text-slate-500 text-[9px] font-mono font-bold tracking-tighter uppercase">BAS</div>
                <div className="absolute left-2.5 text-slate-500 text-[9px] font-mono font-bold tracking-tighter uppercase">GAUCHE</div>
                <div className="absolute right-2.5 text-slate-500 text-[9px] font-mono font-bold tracking-tighter uppercase">DROITE</div>
                
                {/* Crosshairs lines */}
                <div className="absolute w-[1px] h-[80%] bg-white/5 pointer-events-none" />
                <div className="absolute h-[1px] w-[80%] bg-white/5 pointer-events-none" />

                {/* The Floating Thumb Stick */}
                <div 
                  style={{ 
                    transform: `translate(${joystickPos.x}px, ${joystickPos.y}px)`,
                    transition: isDraggingJoystick ? 'none' : 'transform 0.1s ease-out'
                  }}
                  className={`w-14 h-14 bg-gradient-to-br from-[#00d2ff] to-[#0066ff] rounded-full border border-white/30 shadow-2xl flex items-center justify-center pointer-events-none ${
                    isDraggingJoystick ? 'ring-4 ring-cyan-400/50 scale-95 opacity-100' : 'opacity-85'
                  }`}
                >
                  <div className="w-6 h-6 bg-slate-900/40 rounded-full border border-white/10" />
                </div>
              </div>
            </div>
            
            <p className="text-[9px] text-zinc-500 font-mono text-center">
              Glissez et dirigez le stick central. <br />
              <span className="text-zinc-400 font-sans">Clavier : Flèches / Z Q S D</span>
            </p>
          </div>

          {/* Section Droite : Boutons d'Action de Console */}
          <div className="flex-1 w-full max-w-lg select-none">
            <div className="flex justify-between items-center mb-2 border-b border-white/5 pb-1.5">
              <span className="text-[10px] font-mono font-bold tracking-widest text-emerald-400 uppercase">TACTIQUES DE JEU</span>
              <span className="text-[9px] text-zinc-500 font-mono">6 vs 6 HOMMES - MODE ARCADE</span>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              
              {/* Passe */}
              <button
                onClick={handleUserPass}
                className="flex flex-col items-center justify-center p-3 rounded-xl border border-emerald-500/20 bg-emerald-950/15 hover:bg-emerald-950/30 transition-all cursor-pointer group active:scale-95"
              >
                <span className="text-[13px] font-bold font-mono text-emerald-400 group-hover:text-emerald-300">Passe</span>
                <span className="text-[9px] text-zinc-500 font-sans mt-0.5 font-mono">Passe Courte [P]</span>
              </button>

              {/* Longue Passe */}
              <button
                onClick={handleUserLongPass}
                className="flex flex-col items-center justify-center p-3 rounded-xl border border-cyan-500/20 bg-cyan-950/15 hover:bg-cyan-950/30 transition-all cursor-pointer group active:scale-95"
              >
                <span className="text-[13px] font-bold font-mono text-cyan-400 group-hover:text-cyan-300">Lobe / Longue</span>
                <span className="text-[9px] text-zinc-500 font-sans mt-0.5 font-mono">Lob Aérien [L]</span>
              </button>

              {/* Tir */}
              <button
                onClick={handleUserShoot}
                className="flex flex-col items-center justify-center p-3 rounded-xl border border-red-500/20 bg-red-950/15 hover:bg-red-950/30 transition-all cursor-pointer group active:scale-95"
              >
                <span className="text-[13px] font-bold font-mono text-red-400 group-hover:text-red-350">Super Tir</span>
                <span className="text-[9px] text-zinc-500 font-sans mt-0.5 font-mono">Frappe But [T]</span>
              </button>

              {/* Tacle */}
              <button
                onClick={handleUserTackle}
                className="flex flex-col items-center justify-center p-3 rounded-xl border border-amber-500/20 bg-amber-950/15 hover:bg-amber-950/30 transition-all cursor-pointer group active:scale-95"
              >
                <span className="text-[13px] font-bold font-mono text-amber-500 group-hover:text-amber-400">Tacle Glissé</span>
                <span className="text-[9px] text-zinc-500 font-sans mt-0.5 font-mono">Intercepter [Espace]</span>
              </button>

              {/* Presser */}
              <button
                onClick={handleUserPressing}
                className="flex flex-col items-center justify-center p-3 rounded-xl border border-purple-500/20 bg-purple-950/15 hover:bg-purple-950/30 transition-all cursor-pointer group active:scale-95"
              >
                <span className="text-[13px] font-bold font-mono text-purple-400 group-hover:text-purple-300">Pressing</span>
                <span className="text-[9px] text-zinc-500 font-sans mt-0.5 font-mono">Presser IA [E]</span>
              </button>

              {/* Vitesse */}
              <button
                onMouseDown={() => {
                  mobileInputRef.current.sprint = true;
                  setIsSprintPressed(true);
                }}
                onMouseUp={() => {
                  mobileInputRef.current.sprint = false;
                  setIsSprintPressed(false);
                }}
                onMouseLeave={() => {
                  mobileInputRef.current.sprint = false;
                  setIsSprintPressed(false);
                }}
                onTouchStart={(e) => {
                  e.preventDefault();
                  mobileInputRef.current.sprint = true;
                  setIsSprintPressed(true);
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  mobileInputRef.current.sprint = false;
                  setIsSprintPressed(false);
                }}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all cursor-pointer select-none active:scale-95 ${
                  isSprintPressed 
                    ? 'border-pink-500 bg-pink-500/25 scale-95 shadow-lg shadow-pink-500/10' 
                    : 'border-pink-500/20 bg-pink-950/15 hover:bg-pink-950/30'
                }`}
              >
                <span className="text-[13px] font-bold font-mono text-pink-400">Vitesse Max</span>
                <span className="text-[9px] text-zinc-500 font-sans mt-0.5 font-mono">Sprint [Shift]</span>
              </button>

            </div>
          </div>
        </div>

        {/* Control Buttons for Match Command */}
        <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="flex items-center justify-center gap-2 py-3 px-4 font-bold rounded-xl border-0 transition-all bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs tracking-wider font-mono uppercase italic shadow-md shadow-blue-500/10 cursor-pointer active:scale-95"
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            {isPlaying ? 'PAUSE' : 'JOUER'}
          </button>

          <button
            onClick={() => {
              resetAfterGoal('home');
              setScoreHome(0);
              setScoreAway(0);
              setIsPlaying(true);
              setIsGameOver(false);
              stateRef.current.scoreHome = 0;
              stateRef.current.scoreAway = 0;
              stateRef.current.realTimeElapsedMs = 0;
            }}
            className="flex items-center justify-center gap-2 py-3 px-4 font-bold border border-white/10 rounded-xl hover:bg-slate-900 transition-colors text-xs tracking-wider font-mono text-zinc-300 uppercase italic cursor-pointer"
          >
            <RefreshCw size={14} />
            RECOMMENCER
          </button>

          <button
            onClick={onQuit}
            className="flex items-center justify-center gap-2 py-3 px-4 font-bold border border-[#da291c]/30 hover:bg-red-950/20 text-red-400 rounded-xl transition-colors text-xs tracking-wider font-mono uppercase italic cursor-pointer"
          >
            QUITTER
          </button>

          <button
            onClick={() => setIsMuted(!isMuted)}
            className="flex items-center justify-center gap-2 py-3 px-4 font-bold border border-white/10 rounded-xl hover:bg-slate-900 transition-colors text-xs tracking-wider text-zinc-300 font-mono uppercase italic cursor-pointer"
          >
            <Volume2 size={14} className={isMuted ? 'text-zinc-650' : 'text-blue-400'} />
            SON: {isMuted ? 'OFF' : 'ON'}
          </button>
        </div>

        {/* Tactical Command Guide panel */}
        <div className="w-full bg-[#0b1022] border border-white/5 rounded-xl p-4 mt-4">
          <p className="text-xs font-bold text-cyan-400 mb-2 font-mono flex items-center gap-2 uppercase tracking-wide">
            <Target size={14} /> GUIDE DE COMMANDE : COMMENT CONDUIRE VOTRE ÉQUIPE
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-zinc-300">
            <div>
              <p className="font-semibold mb-1 text-zinc-200 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider">🔵 EN POSSESSION :</p>
              <ul className="list-disc pl-4 space-y-1.5 text-slate-400">
                <li><kbd className="bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-900/50 text-cyan-400 font-bold font-mono text-[10px]">Touche P</kbd> : Passe automatique vers un coéquipier démarqué.</li>
                <li><kbd className="bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-900/50 text-cyan-400 font-bold font-mono text-[10px]">Touche T</kbd> : Déclencher un tir ciblé vers le but adverse.</li>
                <li><kbd className="bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-900/50 text-cyan-400 font-bold font-mono text-[10px]">Clic Gauche</kbd> : Envoyer directement le ballon à cet endroit du terrain.</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold mb-1 text-zinc-200 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider">🛡️ EN DÉFENSE / TACTIQUE :</p>
              <ul className="list-disc pl-4 space-y-1.5 text-slate-400">
                <li><kbd className="bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-900/50 text-cyan-400 font-bold font-mono text-[10px]">Touche E</kbd> / <kbd className="bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-900/50 text-cyan-400 font-bold font-mono text-[10px]">Tab</kbd> : Prendre le contrôle du joueur le plus près.</li>
                <li><kbd className="bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-900/50 text-cyan-400 font-bold font-mono text-[10px]">Espace</kbd> ou <kbd className="bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-900/50 text-cyan-400 font-bold font-mono text-[10px]">Clic Cible</kbd> : Engager un pressing et un tacle glissé.</li>
                <li>L'alignement défensif s'adapte en temps réel selon la possession de balle.</li>
              </ul>
            </div>
          </div>
        </div>

      </div>

      {/* Side Menu: Live Commentary & Stats */}
      <div className="w-full xl:w-80 flex flex-col gap-4">
        
        {/* Live Match Stats */}
        <div className="bg-[#0c1326]/80 border border-white/5 rounded-xl p-4 flex flex-col">
          <h3 className="text-xs font-bold tracking-wider text-slate-205 mb-3 border-b border-white/5 pb-2 font-mono uppercase italic">STATISTIQUES LIVE</h3>
          
          <div className="space-y-3.5 text-xs">
            {/* Shots */}
            <div>
              <div className="flex justify-between text-slate-350 mb-1 font-mono">
                <span>Tirs au but</span>
                <span className="font-bold text-white">{stats.shotsA} vs {stats.shotsB}</span>
              </div>
              <div className="w-full bg-zinc-800/80 h-2 rounded-full overflow-hidden flex">
                <div style={{ width: `${(stats.shotsA / (stats.shotsA + stats.shotsB || 1)) * 100}%` }} className="bg-blue-500 h-full" />
                <div style={{ width: `${(stats.shotsB / (stats.shotsA + stats.shotsB || 1)) * 105}%` }} className="bg-slate-650 h-full" />
              </div>
            </div>

            {/* Passes */}
            <div>
              <div className="flex justify-between text-slate-350 mb-1 font-mono">
                <span>Passes</span>
                <span className="font-bold text-white">{stats.passesA} vs {stats.passesB}</span>
              </div>
              <div className="w-full bg-zinc-800/80 h-2 rounded-full overflow-hidden flex">
                <div style={{ width: `${(stats.passesA / (stats.passesA + stats.passesB || 1)) * 100}%` }} className="bg-[#00d2ff] h-full" />
                <div style={{ width: `${(stats.passesB / (stats.passesA + stats.passesB || 1)) * 100}%` }} className="bg-slate-650 h-full" />
              </div>
            </div>
            
            {/* Possession */}
            <div>
              <div className="flex justify-between text-slate-350 mb-1 font-mono">
                <span>Possession Estimée</span>
                <span className="font-bold text-white">48% vs 52%</span>
              </div>
              <div className="w-full bg-zinc-800/80 h-2 rounded-full overflow-hidden flex">
                <div style={{ width: '48%' }} className="bg-blue-500 h-full" />
                <div style={{ width: '52%' }} className="bg-slate-650 h-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Live Commentary */}
        <div className="bg-[#0c1326]/80 border border-white/5 rounded-xl p-4 flex-1 flex flex-col min-h-[300px] xl:min-h-0">
          <h3 className="text-xs font-bold tracking-wider text-slate-205 mb-3 border-b border-white/5 pb-2 font-mono uppercase italic">COMMENTAIRES DU MATCH</h3>
          
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 max-h-[350px]">
            {commentaries.length === 0 ? (
              <p className="text-zinc-650 text-xs italic text-center py-6 font-sans">Le coup d'envoi n'a pas encore été donné.</p>
            ) : (
              commentaries.map(cmt => (
                <div key={cmt.id} className="text-xs flex gap-2 leading-relaxed">
                  <span className="font-bold text-blue-400 text-[10px] shrink-0 font-mono">[{cmt.minute}']</span>
                  <p className={
                    cmt.type === 'goal' ? 'text-amber-400 font-bold font-sans' :
                    cmt.type === 'danger' ? 'text-red-400 font-semibold font-sans' :
                    cmt.type === 'save' ? 'text-cyan-400 font-sans' :
                    cmt.type === 'whistle' ? 'text-cyan-350 font-semibold font-mono' :
                    'text-zinc-300 font-sans'
                  }>
                    {cmt.text}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
