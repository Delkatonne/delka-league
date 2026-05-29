import { Team, Player } from '../types';

// Preset roster names for all 30 teams to make the simulation highly professional & organic!
const TEAM_ROSTERS: Record<string, string[]> = {
  psg: ['G. Donnarumma', 'Marquinhos', 'Achraf Hakimi', 'Vitinha', 'Warren Zaïre-Emery', 'Ousmane Dembélé'],
  rma: ['Thibaut Courtois', 'Antonio Rüdiger', 'Ferland Mendy', 'Jude Bellingham', 'Luka Modric', 'Kylian Mbappé'],
  fcb: ['M. ter Stegen', 'Ronald Araújo', 'Jules Koundé', 'Pedri', 'Lamine Yamal', 'R. Lewandowski'],
  mci: ['Ederson Moraes', 'Rúben Dias', 'Kyle Walker', 'Rodri', 'Kevin De Bruyne', 'Erling Haaland'],
  bay: ['Manuel Neuer', 'Dayot Upamecano', 'Alphonso Davies', 'Joshua Kimmich', 'Jamal Musiala', 'Harry Kane'],
  liv: ['Alisson Becker', 'Virgil van Dijk', 'I. Konaté', 'Alexis Mac Allister', 'Luis Díaz', 'Mohamed Salah'],
  ars: ['David Raya', 'William Saliba', 'Gabriel Magalhães', 'Declan Rice', 'Martin Ødegaard', 'Bukayo Saka'],
  int: ['Yann Sommer', 'A. Bastoni', 'Benjamin Pavard', 'Hakan Çalhanoğlu', 'Nicolò Barella', 'Lautaro Martínez'],
  juv: ['M. Di Gregorio', 'Bremer', 'Danilo', 'Teun Koopmeiners', 'Kenan Yildiz', 'Dušan Vlahović'],
  acm: ['Mike Maignan', 'Fikayo Tomori', 'Theo Hernandez', 'T. Reijnders', 'Christian Pulisic', 'Rafael Leão'],
  bvb: ['Gregor Kobel', 'N. Schlotterbeck', 'Waldemar Anton', 'Julian Brandt', 'Marcel Sabitzer', 'Serhou Guirassy'],
  atm: ['Jan Oblak', 'José Giménez', 'Robin Le Normand', 'Antoine Griezmann', 'Rodrigo De Paul', 'Julian Alvarez'],
  che: ['Robert Sánchez', 'Levi Colwill', 'Reece James', 'Enzo Fernández', 'Moisés Caicedo', 'Cole Palmer'],
  mun: ['André Onana', 'Matthijs de Ligt', 'Lisandro Martínez', 'Bruno Fernandes', 'Kobbie Mainoo', 'Marcus Rashford'],
  nap: ['Alex Meret', 'A. Buongiorno', 'Giovanni Di Lorenzo', 'Stanislav Lobotka', 'Scott McTominay', 'K. Kvaratskhelia'],
  om: ['Gerónimo Rulli', 'Leonardo Balerdi', 'Michael Murillo', 'P. Højbjerg', 'Adrien Rabiot', 'Mason Greenwood'],
  ol: ['Lucas Perri', 'Duje Caleta-Car', 'Nicolas Tagliafico', 'Corentin Tolisso', 'Rayan Cherki', 'A. Lacazette'],
  asm: ['Philipp Köhn', 'Thilo Kehrer', 'Wilfried Singo', 'Denis Zakaria', 'Takumi Minamino', 'Folarin Balogun'],
  por: ['Diogo Costa', 'Nehuén Pérez', 'Zaidu Sanusi', 'Alan Varela', 'Nico González', 'Samu Omorodion'],
  slb: ['Anatoliy Trubin', 'António Silva', 'Nicolás Otamendi', 'Orkun Kökçü', 'Ángel Di María', 'V. Pavlidis'],
  aja: ['Remko Pasveer', 'Josip Sutalo', 'Devyne Rensch', 'Jordan Henderson', 'Kenneth Taylor', 'Brian Brobbey'],
  cel: ['Kasper Schmeichel', 'C. Carter-Vickers', 'Alistair Johnston', 'Callum McGregor', 'Reo Hatate', 'Kyogo Furuhashi'],
  boc: ['Sergio Romero', 'Marcos Rojo', 'Luis Advíncula', 'Cristian Medina', 'Kevin Zenón', 'Edinson Cavani'],
  fla: ['Agustín Rossi', 'Léo Pereira', 'David Luiz', 'Gerson', 'De Arrascaeta', 'Pedro'],
  fra: ['Mike Maignan', 'William Saliba', 'Dayot Upamecano', 'N\'Golo Kanté', 'Antoine Griezmann', 'Kylian Mbappé'],
  bra: ['Alisson Becker', 'Marquinhos', 'Éder Militão', 'Bruno Guimarães', 'Lucas Paquetá', 'Vinícius Jr.'],
  arg: ['E. Martínez', 'Cristian Romero', 'Nicolas Tagliafico', 'Rodrigo De Paul', 'Alexis Mac Allister', 'Lionel Messi'],
  ger: ['Manuel Neuer', 'Antonio Rüdiger', 'Joshua Kimmich', 'Robert Andrich', 'Florian Wirtz', 'Jamal Musiala'],
  esp: ['David Raya', 'Aymeric Laporte', 'Dani Carvajal', 'Rodri', 'Pedri', 'Lamine Yamal'],
  ita: ['G. Donnarumma', 'Alessandro Bastoni', 'Federico Dimarco', 'Nicolò Barella', 'Manuel Locatelli', 'Federico Chiesa']
};

/**
 * Dynamically generates 6 functional players with realistic ratings matching their positions 
 * and scaled by their team stats (attack, midfield, defense).
 */
export function generatePlayersForTeam(team: Team, isHome: boolean, pitchWidth: number, pitchHeight: number): Player[] {
  const names = TEAM_ROSTERS[team.id] || [
    `G. ${team.shortName}`,
    `D. ${team.shortName} 1`,
    `D. ${team.shortName} 2`,
    `M. ${team.shortName} 1`,
    `M. ${team.shortName} 2`,
    `A. ${team.shortName}`
  ];

  const roles: ('GK' | 'DEF' | 'MID' | 'FWD')[] = ['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD'];
  
  const widthA = pitchWidth;
  const heightA = pitchHeight;

  // Preset tactical positions inside 900x550
  const positions = [
    { role: 'GK' as const, x: isHome ? 45 : widthA - 45, y: heightA / 2, name: names[0] },
    { role: 'DEF' as const, x: isHome ? 220 : widthA - 220, y: heightA * 0.28, name: names[1] },
    { role: 'DEF' as const, x: isHome ? 220 : widthA - 220, y: heightA * 0.72, name: names[2] },
    { role: 'MID' as const, x: isHome ? 420 : widthA - 420, y: heightA * 0.3, name: names[3] },
    { role: 'MID' as const, x: isHome ? 420 : widthA - 420, y: heightA * 0.7, name: names[4] },
    { role: 'FWD' as const, x: isHome ? 600 : widthA - 600, y: heightA / 2, name: names[5] }
  ];

  // Seeded random helper based on team ID and player role
  const getSeededValue = (seedStr: string, base: number, variance: number): number => {
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
      hash = seedStr.charCodeAt(i) + ((hash << 5) - hash);
    }
    const val = (Math.abs(hash) % 100) / 100; // 0.0 to 1.0
    return Math.round(base - variance + val * (variance * 2));
  };

  return positions.map((p, idx) => {
    const roleSeed = `${team.id}_${idx}_${p.role}`;
    
    // Stats generation logic
    let vitesse = 70;
    let tir = 60;
    let passe = 65;
    let precision = 65;
    let defense = 50;
    let endurance = 75;

    if (p.role === 'FWD') {
      vitesse = getSeededValue(roleSeed, team.attack, 5);
      tir = getSeededValue(roleSeed, team.attack + 3, 4);
      passe = getSeededValue(roleSeed, team.midfield * 0.85, 5);
      precision = getSeededValue(roleSeed, team.attack - 2, 5);
      defense = getSeededValue(roleSeed, team.defense * 0.4, 8);
      endurance = getSeededValue(roleSeed, 82, 8);
    } else if (p.role === 'MID') {
      vitesse = getSeededValue(roleSeed, team.midfield * 0.95, 6);
      tir = getSeededValue(roleSeed, team.attack * 0.8, 8);
      passe = getSeededValue(roleSeed, team.midfield + 3, 4);
      precision = getSeededValue(roleSeed, team.midfield, 5);
      defense = getSeededValue(roleSeed, team.defense * 0.7, 7);
      endurance = getSeededValue(roleSeed, 88, 6);
    } else if (p.role === 'DEF') {
      vitesse = getSeededValue(roleSeed, team.defense * 0.9, 7);
      tir = getSeededValue(roleSeed, team.attack * 0.5, 10);
      passe = getSeededValue(roleSeed, team.midfield * 0.8, 6);
      precision = getSeededValue(roleSeed, team.midfield * 0.75, 6);
      defense = getSeededValue(roleSeed, team.defense + 3, 4);
      endurance = getSeededValue(roleSeed, 85, 7);
    } else if (p.role === 'GK') {
      vitesse = getSeededValue(roleSeed, 52, 6);
      tir = getSeededValue(roleSeed, 42, 5);
      passe = getSeededValue(roleSeed, team.midfield * 0.8, 5);
      precision = getSeededValue(roleSeed, team.defense + 2, 4); // GK reflex/placement
      defense = getSeededValue(roleSeed, team.defense + 5, 3);
      endurance = getSeededValue(roleSeed, 78, 5);
    }

    // Seeded random helper for condition
    const condRoll = getSeededValue(roleSeed + "_cond", 50, 50); // range up to 100
    let condition: 'excellent' | 'good' | 'normal' | 'poor' | 'terrible' = 'normal';
    let statModifier = 1.0;
    if (condRoll < 15) {
      condition = 'excellent';
      statModifier = 1.12; // +12% performance boost
    } else if (condRoll < 40) {
      condition = 'good';
      statModifier = 1.06; // +6% boost
    } else if (condRoll < 80) {
      condition = 'normal';
      statModifier = 1.0;
    } else if (condRoll < 95) {
      condition = 'poor';
      statModifier = 0.92; // -8% drop
    } else {
      condition = 'terrible';
      statModifier = 0.82; // -18% drop
    }

    vitesse = Math.round(vitesse * statModifier);
    tir = Math.round(tir * statModifier);
    passe = Math.round(passe * statModifier);
    precision = Math.round(precision * statModifier);
    defense = Math.round(defense * statModifier);
    endurance = Math.round(endurance * statModifier);

    // Clamp stats between 40 and 99
    vitesse = Math.max(40, Math.min(99, vitesse));
    tir = Math.max(40, Math.min(99, tir));
    passe = Math.max(40, Math.min(99, passe));
    precision = Math.max(40, Math.min(99, precision));
    defense = Math.max(40, Math.min(99, defense));
    endurance = Math.max(40, Math.min(99, endurance));

    // Map these stats to the physical engine fields
    const physicsSpeed = vitesse / 10 + 2.5; // range ~6.5 to 12.4
    const physicsAccuracy = precision / 100; // range ~0.4 to 0.99
    const physicsPower = tir / 8 + 3; // range ~8 to 15.3

    return {
      id: `${isHome ? 'home' : 'away'}_${idx}`,
      name: p.name,
      number: idx === 0 ? 1 : idx === 5 ? 9 : idx === 3 ? 10 : idx + 3,
      role: p.role,
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      speed: physicsSpeed,
      accuracy: physicsAccuracy,
      power: physicsPower,
      stamina: endurance,

      // Live Stats flat fields
      vitesse,
      tir,
      passe,
      precision,
      defense,
      endurance,
      condition
    };
  });
}
