// The data of the desk, in memory. Only loaders and API routes import this
// file: the client build must not contain it. To check, build the playground
// and look for the string below in `dist/client`.
export const SERVER_ONLY_MARKER = 'desk-records-never-leave-the-server';

export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';

export interface Mission {
  id: string;
  title: string;
  rank: Rank;
  client: string;
  reward: number;
  brief: string;
  /** The names of the squad members on it. */
  crew: string[];
  postedAt: Date;
  accepted: number;
}

export interface Member {
  name: string;
  title: string;
  nature: string;
  bio: string;
  stats: { speed: number; power: number; focus: number };
}

export interface Report {
  at: Date;
  from: string;
  text: string;
}

const posted = (day: number) => new Date(Date.UTC(2026, 10, day, 9, 30));

function seed() {
  const missions: Mission[] = [
    {
      id: 'salt-road',
      title: 'Escort the salt merchant',
      rank: 'C',
      client: 'Oda, salt merchant',
      reward: 45000,
      brief:
        'Three carts, one mountain pass, and a merchant who talks too much. Bring them to the coast before the snow.',
      crew: ['Ren', 'Tomo'],
      postedAt: posted(3),
      accepted: 0,
    },
    {
      id: 'sunken-bell',
      title: 'Raise the sunken bell',
      rank: 'B',
      client: 'Temple of the lake',
      reward: 120000,
      brief:
        'The bell has rung under water for nine nights. Bring it up, and find out who rings it.',
      crew: ['Mizu', 'Ren'],
      postedAt: posted(7),
      accepted: 0,
    },
    {
      id: 'paper-thief',
      title: 'Catch the paper thief',
      rank: 'D',
      client: 'The village archive',
      reward: 8000,
      brief:
        'Blank scrolls go missing each morning. Written ones do not. The archivist suspects a goat.',
      crew: ['Tomo'],
      postedAt: posted(9),
      accepted: 0,
    },
    {
      id: 'glass-bridge',
      title: 'Hold the glass bridge',
      rank: 'A',
      client: 'Border guard',
      reward: 310000,
      brief:
        'One crossing, one night, no reinforcements. Nobody passes until the signal fire is lit.',
      crew: ['Kaede', 'Ren', 'Mizu'],
      postedAt: posted(12),
      accepted: 0,
    },
    {
      id: 'quiet-storm',
      title: 'Stop the storm that makes no sound',
      rank: 'S',
      client: 'Classified',
      reward: 980000,
      brief:
        'It has moved against the wind since spring. Go to its center and bring back what is there.',
      crew: ['Kaede', 'Mizu'],
      postedAt: posted(15),
      accepted: 0,
    },
    {
      id: 'lost-kite',
      title: 'Find a very large kite',
      rank: 'D',
      client: 'A child, aged six',
      reward: 300,
      brief: 'Red, twelve meters wide, last seen above the bakery.',
      crew: ['Tomo', 'Ren'],
      postedAt: posted(18),
      accepted: 0,
    },
  ];

  const members: Member[] = [
    {
      name: 'Kaede',
      title: 'Captain',
      nature: 'Wind',
      bio: 'Plans for three outcomes and packs for the fourth.',
      stats: { speed: 72, power: 88, focus: 95 },
    },
    {
      name: 'Ren',
      title: 'Scout',
      nature: 'Lightning',
      bio: 'Has already left. Will explain on return.',
      stats: { speed: 97, power: 61, focus: 54 },
    },
    {
      name: 'Mizu',
      title: 'Diver',
      nature: 'Water',
      bio: 'Can hold a breath for eleven minutes, and a grudge for longer.',
      stats: { speed: 58, power: 79, focus: 83 },
    },
    {
      name: 'Tomo',
      title: 'Apprentice',
      nature: 'Earth',
      bio: 'Counts everything. Usually right.',
      stats: { speed: 49, power: 55, focus: 71 },
    },
  ];

  return {
    marker: SERVER_ONLY_MARKER,
    missions,
    members,
    /** How many times each loader ran, by route identifier. */
    runs: {} as Record<string, number>,
  };
}

// The pages and the API routes are two bundles in production, and modules are
// loaded again after an edit in development: one desk for all of them.
const KEY = Symbol.for('rasengan-router-demo.desk');
const store = globalThis as { [KEY]?: ReturnType<typeof seed> };

export const desk = (store[KEY] ??= seed());

export function findMission(id: string | undefined) {
  return desk.missions.find((mission) => mission.id === id);
}

export function findMember(name: string | undefined) {
  return desk.members.find((member) => member.name === name);
}

export function acceptMission(id: string | undefined) {
  const mission = findMission(id);
  if (mission) mission.accepted += 1;
  return mission;
}

export function postMission(input: {
  title: string;
  rank: Rank;
  brief: string;
}) {
  const base =
    input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'mission';
  // "new" is the path of the form
  let id = base === 'new' ? 'new-mission' : base;
  for (let n = 2; findMission(id); n++) id = `${base}-${n}`;

  const mission: Mission = {
    ...input,
    id,
    client: 'You',
    reward: 1000,
    crew: ['Tomo'],
    postedAt: new Date(),
    accepted: 0,
  };
  desk.missions.unshift(mission);
  return mission;
}

export function reportsOf(mission: Mission): Report[] {
  return mission.crew.map((from, index) => ({
    at: new Date(mission.postedAt.getTime() + (index + 1) * 5_400_000),
    from,
    text: [
      'Reached the meeting point. No sign of trouble, which is a sign of trouble.',
      'Found tracks. Following them until dusk.',
      'Regrouped with the others. Continuing at first light.',
    ][index % 3]!,
  }));
}
