export type MatchReason =
  | 'exact'
  | 'prefix'
  | 'phrase'
  | 'alias'
  | 'acronym'
  | 'typo'
  | 'phonetic'
  | 'fuzzy'
  | 'genre'
  | 'author';

export interface SearchFields {
  title: string;
  secondary?: string; // author, artist
  tags?: string[]; // genre, category, subgenre, keywords
  popularity?: number; // tie-breaker (0..100 or similar)
}

export interface SearchResult<T> {
  item: T;
  score: number;
  reason: MatchReason;
  matchedAlias?: string;
}

export interface SearchOptions {
  limit?: number;
  cacheKey?: string;
  strictExactPruning?: boolean;
  /** Minimum score cutoff for returning a result (default 260). */
  minScore?: number;
}

export interface SearchResponse<T> {
  results: SearchResult<T>[];
  suggestion: string | null;
}

export const MATCH_REASON_LABEL: Partial<Record<MatchReason, string>> = {
  alias: 'Related',
  acronym: 'Acronym',
  typo: 'Typo fix',
  phonetic: 'Sounds like',
  fuzzy: 'Close match',
  genre: 'Category',
  author: 'Creator',
};

const STOP_WORDS = new Set([
  'the',
  'of',
  'a',
  'an',
  'and',
  'in',
  'on',
  'to',
  'for',
  'at',
  'by',
  'with',
  'vs',
  'edition',
  'version',
  'online',
  'unblocked',
  'game',
  'games',
]);

const ROMAN_TO_DIGIT: Record<string, string> = {
  ii: '2',
  iii: '3',
  iv: '4',
  vi: '6',
  vii: '7',
  viii: '8',
  ix: '9',
  xi: '11',
  xii: '12',
};

const DIGIT_TO_WORD: Record<string, string> = {
  '0': 'zero',
  '1': 'one',
  '2': 'two',
  '3': 'three',
  '4': 'four',
  '5': 'five',
  '6': 'six',
  '7': 'seven',
  '8': 'eight',
  '9': 'nine',
};

interface AliasGroupDef {
  id: string;
  kind: 'franchise' | 'genre';
  label: string;
  terms: string[];
  /** Optional phrases that match a title even when only part appears as a cluster anchor. */
  matchTokens?: string[][];
}

/**
 * Rich bidirectional alias, acronym, franchise, and vibe graph.
 * Franchise clusters strongly cross-link related games (e.g. "geometry dash" <-> "web dashers").
 * Genre clusters gently expand category/vibe queries (e.g. "fps" -> shooter games).
 */
const ALIAS_GROUPS: AliasGroupDef[] = [
  // ---- Franchise / Game Cross-Link Clusters ----
  {
    id: 'geometry-dash',
    kind: 'franchise',
    label: 'Geometry Dash',
    terms: [
      'geometry dash',
      'geometry dash webport',
      'web dashers',
      'gd',
      'gdash',
      'geom dash',
      'g dash',
      'dasher',
      'dashers',
      'geo dash',
      'geometry',
      'robtop',
    ],
  },
  {
    id: 'fnaf',
    kind: 'franchise',
    label: 'Five Nights at Freddy\'s',
    terms: ['fnaf', 'five nights at freddys', 'five nights', 'freddy', 'freddys', 'security breach', 'sister location', 'ultimate custom night', 'ucn', 'pizzeria simulator'],
  },
  {
    id: 'fnf',
    kind: 'franchise',
    label: 'Friday Night Funkin',
    terms: ['fnf', 'friday night funkin', 'friday night funking', 'funkin', 'boyfriend rhythm', 'week 7', 'vs whitty', 'vs tricky', 'vs shaggy'],
  },
  {
    id: 'minecraft',
    kind: 'franchise',
    label: 'Minecraft',
    terms: ['mc', 'minecraft', 'eaglercraft', 'eagler', 'mine craft', 'classicube', 'blockcraft', 'mineclone', 'survivalcraft', 'creeper'],
  },
  {
    id: 'cookie-clicker',
    kind: 'franchise',
    label: 'Cookie Clicker',
    terms: ['cc', 'cookie clicker', 'cookieclicker', 'orteil', 'grandma clicker'],
  },
  {
    id: 'buckshot-roulette',
    kind: 'franchise',
    label: 'Buckshot Roulette',
    terms: ['buckshot roulette', 'buckshot', 'shotgun roulette', 'mike klubnika'],
  },
  {
    id: 'pizza-tower',
    kind: 'franchise',
    label: 'Pizza Tower',
    terms: ['pizza tower', 'pizzatower', 'peppino', 'noise tower'],
  },
  {
    id: 'retro-bowl',
    kind: 'franchise',
    label: 'Retro Bowl',
    terms: ['rb', 'retro bowl', 'retrobowl', 'rb college', 'retro bowl college', 'nfl retro'],
  },
  {
    id: '1v1-lol',
    kind: 'franchise',
    label: '1v1.LOL',
    terms: ['1v1', '1v1 lol', '1v1lol', 'one v one', 'build fight', 'justbuild'],
  },
  {
    id: 'subway-surfers',
    kind: 'franchise',
    label: 'Subway Surfers',
    terms: ['ss', 'subway surfers', 'subwaysurfers', 'subway runner', 'subway surf'],
  },
  {
    id: 'slope',
    kind: 'franchise',
    label: 'Slope',
    terms: ['slope', 'slope run', 'slope city', 'slope tunnel', 'slope ball'],
  },
  {
    id: 'ovo',
    kind: 'franchise',
    label: 'OvO',
    terms: ['ovo', 'ovo dimensions', 'ovo 2', 'ovo 3', 'dedra'],
  },
  {
    id: 'ice-dodo',
    kind: 'franchise',
    label: 'Ice Dodo',
    terms: ['ice dodo', 'icedodo', 'dodo', 'onionfist'],
  },
  {
    id: 'bloons-td',
    kind: 'franchise',
    label: 'Bloons TD',
    terms: ['btd', 'btd5', 'btd4', 'btd6', 'bloons', 'bloons td', 'bloons tower defense', 'balloon tower defense'],
  },
  {
    id: 'pvz',
    kind: 'franchise',
    label: 'Plants vs Zombies',
    terms: ['pvz', 'plants vs zombies', 'plants versus zombies', 'plant vs zombie'],
  },
  {
    id: 'mario',
    kind: 'franchise',
    label: 'Super Mario',
    terms: ['sm64', 'smb', 'smw', 'super mario', 'mario', 'mario kart', 'mario 64', 'luigi', 'yoshi', 'peach', 'bowser', 'nintendo mario'],
  },
  {
    id: 'sonic',
    kind: 'franchise',
    label: 'Sonic',
    terms: ['sonic', 'sonic the hedgehog', 'sonic advance', 'sonic exe', 'sega sonic', 'tails', 'knuckles'],
  },
  {
    id: 'pokemon',
    kind: 'franchise',
    label: 'Pokemon',
    terms: ['pokemon', 'pkmn', 'poke', 'emerald', 'firered', 'leafgreen', 'ruby', 'sapphire', 'pikachu', 'showdown'],
  },
  {
    id: 'gta',
    kind: 'franchise',
    label: 'Grand Theft Auto',
    terms: ['gta', 'grand theft auto', 'vice city', 'san andreas', 'liberty city'],
  },
  {
    id: 'doom',
    kind: 'franchise',
    label: 'DOOM',
    terms: ['doom', 'freedoom', 'doom 2', 'doom 64', 'doomguy'],
  },
  {
    id: 'pacman',
    kind: 'franchise',
    label: 'Pac-Man',
    terms: ['pacman', 'pac man', 'ms pacman', 'pac'],
  },
  {
    id: 'tetris',
    kind: 'franchise',
    label: 'Tetris',
    terms: ['tetris', 'tetrio', 'tetr io', 'tetr', 'tetriz', 'block puzzle'],
  },
  {
    id: 'snake',
    kind: 'franchise',
    label: 'Snake',
    terms: ['snake', 'google snake', 'slither', 'slither io', 'wormate'],
  },
  {
    id: 'chess',
    kind: 'franchise',
    label: 'Chess',
    terms: ['chess', 'checkmate', 'chess com', 'lichess'],
  },
  {
    id: 'solitaire',
    kind: 'franchise',
    label: 'Solitaire',
    terms: ['solitaire', 'klondike', 'spider solitaire', 'freecell', 'patience'],
  },
  {
    id: 'uno',
    kind: 'franchise',
    label: 'Uno',
    terms: ['uno', 'four colors', '4 colors'],
  },
  {
    id: 'flappy-bird',
    kind: 'franchise',
    label: 'Flappy Bird',
    terms: ['flappy bird', 'flappybird', 'flappy'],
  },
  {
    id: 'angry-birds',
    kind: 'franchise',
    label: 'Angry Birds',
    terms: ['angry birds', 'angrybirds', 'bad piggies'],
  },
  {
    id: 'cut-the-rope',
    kind: 'franchise',
    label: 'Cut the Rope',
    terms: ['ctr', 'cut the rope', 'om nom'],
  },
  {
    id: 'jetpack-joyride',
    kind: 'franchise',
    label: 'Jetpack Joyride',
    terms: ['jj', 'jetpack joyride', 'jetpack'],
  },
  {
    id: 'temple-run',
    kind: 'franchise',
    label: 'Temple Run',
    terms: ['temple run', 'templerun', 'temple run 2'],
  },
  {
    id: 'drift-boss',
    kind: 'franchise',
    label: 'Drift Boss',
    terms: ['drift boss', 'driftboss', 'drift hunters', 'drifthunters'],
  },
  {
    id: 'moto-x3m',
    kind: 'franchise',
    label: 'Moto X3M',
    terms: ['moto x3m', 'motox3m', 'moto', 'dirt bike', 'dirtbike', 'wheelie bike'],
  },
  {
    id: 'basketball-stars',
    kind: 'franchise',
    label: 'Basketball',
    terms: ['basketball stars', 'basketball random', 'basket random', 'basketball legends', 'hoops', 'bball', 'dunk'],
  },
  {
    id: 'soccer-random',
    kind: 'franchise',
    label: 'Soccer',
    terms: ['soccer random', 'soccer skills', 'soccer stars', 'head soccer', 'penalty', 'world cup', 'fifa', 'futbol'],
  },
  {
    id: 'bitlife',
    kind: 'franchise',
    label: 'BitLife',
    terms: ['bitlife', 'bit life', 'life simulator', 'doglife'],
  },
  {
    id: 'undertale',
    kind: 'franchise',
    label: 'Undertale',
    terms: ['undertale', 'deltarune', 'sans', 'bad time simulator', 'megalovania', 'toby fox'],
  },
  {
    id: 'baldi',
    kind: 'franchise',
    label: 'Baldi\'s Basics',
    terms: ['baldi', 'baldis basics', 'baldi basics', 'school horror'],
  },
  {
    id: 'granny',
    kind: 'franchise',
    label: 'Granny',
    terms: ['granny', 'granny 2', 'granny chapter', 'escape granny'],
  },
  {
    id: 'bendy',
    kind: 'franchise',
    label: 'Bendy',
    terms: ['bendy', 'batim', 'bendy and the ink machine', 'ink machine'],
  },
  {
    id: 'cuphead',
    kind: 'franchise',
    label: 'Cuphead',
    terms: ['cuphead', 'mugman'],
  },
  {
    id: 'terraria',
    kind: 'franchise',
    label: 'Terraria',
    terms: ['terraria', 'paper minecraft', 'sandbox 2d'],
  },
  {
    id: 'roblox',
    kind: 'franchise',
    label: 'Roblox / Obby',
    terms: ['roblox', 'obby', 'brookhaven', 'rainbow friends', 'doors roblox', 'blox'],
  },
  {
    id: 'stickman',
    kind: 'franchise',
    label: 'Stickman',
    terms: ['stickman', 'stick man', 'henry stickmin', 'stick fight', 'stick war', 'stickman hook', 'ragdoll'],
  },
  {
    id: 'papas',
    kind: 'franchise',
    label: 'Papa\'s',
    terms: ['papas', 'papa louie', 'pizzeria', 'burgeria', 'freezeria', 'scooperia', 'taco mia', 'wingeria', 'cupcakeria', 'pancakeria', 'donuteria', 'sushiria', 'hot doggeria'],
  },
  {
    id: 'fireboy-watergirl',
    kind: 'franchise',
    label: 'Fireboy & Watergirl',
    terms: ['fbwg', 'fireboy', 'watergirl', 'fireboy and watergirl', 'fire boy', 'water girl'],
  },
  {
    id: 'smash-karts',
    kind: 'franchise',
    label: 'Smash Karts',
    terms: ['smash karts', 'smashkarts', 'kart', 'karting'],
  },
  {
    id: 'shell-shockers',
    kind: 'franchise',
    label: 'Shell Shockers',
    terms: ['shell shockers', 'shellshockers', 'shell shock', 'egg shooter', 'egg fps'],
  },
  {
    id: 'krunker',
    kind: 'franchise',
    label: 'Krunker',
    terms: ['krunker', 'krunker io', 'krunkerio'],
  },
  {
    id: 'tunnel-rush',
    kind: 'franchise',
    label: 'Tunnel Rush',
    terms: ['tunnel rush', 'tunnelrush', 'tunnel'],
  },
  {
    id: 'run-3',
    kind: 'franchise',
    label: 'Run 3',
    terms: ['run 3', 'run3', 'run 2', 'run2', 'run 1', 'space run'],
  },
  {
    id: 'happy-wheels',
    kind: 'franchise',
    label: 'Happy Wheels',
    terms: ['hw', 'happy wheels', 'happywheels'],
  },
  {
    id: 'whg',
    kind: 'franchise',
    label: 'World\'s Hardest Game',
    terms: ['whg', 'worlds hardest game', 'hardest game'],
  },
  {
    id: 'duck-life',
    kind: 'franchise',
    label: 'Duck Life',
    terms: ['duck life', 'ducklife'],
  },
  {
    id: 'hollow-knight',
    kind: 'franchise',
    label: 'Hollow Knight',
    terms: ['hollow knight', 'silksong', 'hk'],
  },
  {
    id: 'celeste',
    kind: 'franchise',
    label: 'Celeste',
    terms: ['celeste', 'madeline', 'pico 8 celeste'],
  },
  {
    id: 'among-us',
    kind: 'franchise',
    label: 'Among Us',
    terms: ['among us', 'amongus', 'impostor', 'imposter', 'sus'],
  },
  {
    id: 'rocket-league',
    kind: 'franchise',
    label: 'Rocket League',
    terms: ['rl', 'rocket league', 'car soccer', 'rocket soccer', 'sideswipe'],
  },
  {
    id: 'crossy-road',
    kind: 'franchise',
    label: 'Crossy Road',
    terms: ['crossy road', 'crossyroad', 'frogger'],
  },
  {
    id: 'helix-jump',
    kind: 'franchise',
    label: 'Helix Jump',
    terms: ['helix jump', 'helixjump', 'helix'],
  },
  {
    id: '2048',
    kind: 'franchise',
    label: '2048',
    terms: ['2048', '2048 cupcakes', 'threes'],
  },
  {
    id: 'wordle',
    kind: 'franchise',
    label: 'Wordle',
    terms: ['wordle', 'word guess', 'quordle', 'absurdle'],
  },
  {
    id: 'minesweeper',
    kind: 'franchise',
    label: 'Minesweeper',
    terms: ['minesweeper', 'mine sweeper', 'sweeper'],
  },
  {
    id: 'sudoku',
    kind: 'franchise',
    label: 'Sudoku',
    terms: ['sudoku', 'number grid'],
  },
  {
    id: 'drive-mad',
    kind: 'franchise',
    label: 'Drive Mad',
    terms: ['drive mad', 'drivemad', 'fancade', 'monster truck'],
  },
  {
    id: 'eggy-car',
    kind: 'franchise',
    label: 'Eggy Car',
    terms: ['eggy car', 'eggycar', 'egg car'],
  },
  {
    id: 'poly-track',
    kind: 'franchise',
    label: 'PolyTrack',
    terms: ['poly track', 'polytrack', 'trackmania'],
  },
  {
    id: 'monkey-mart',
    kind: 'franchise',
    label: 'Monkey Mart',
    terms: ['monkey mart', 'monkeymart'],
  },
  {
    id: 'tiny-fishing',
    kind: 'franchise',
    label: 'Tiny Fishing',
    terms: ['tiny fishing', 'tinyfishing', 'fishing'],
  },
  {
    id: 'idle-breakout',
    kind: 'franchise',
    label: 'Idle Breakout',
    terms: ['idle breakout', 'idlebreakout', 'brick breaker', 'atari breakout'],
  },
  {
    id: 'doodle-jump',
    kind: 'franchise',
    label: 'Doodle Jump',
    terms: ['doodle jump', 'doodlejump'],
  },
  {
    id: 'bad-ice-cream',
    kind: 'franchise',
    label: 'Bad Ice Cream',
    terms: ['bic', 'bad ice cream', 'bad icecream'],
  },
  {
    id: 'henry-stickmin',
    kind: 'franchise',
    label: 'Henry Stickmin',
    terms: ['henry stickmin', 'escaping the prison', 'stealing the diamond', 'infiltrating the airship', 'fleeing the complex', 'breaking the bank'],
  },
  {
    id: 'riddle-school',
    kind: 'franchise',
    label: 'Riddle School',
    terms: ['riddle school', 'riddle transfer'],
  },
  {
    id: 'rooftop-snipers',
    kind: 'franchise',
    label: 'Rooftop Snipers',
    terms: ['rooftop snipers', 'rooftop', 'getaway shootout'],
  },
  {
    id: 'escape-road',
    kind: 'franchise',
    label: 'Escape Road',
    terms: ['escape road', 'escaperoad', 'police chase', 'smashy road'],
  },
  {
    id: 'vex',
    kind: 'franchise',
    label: 'Vex',
    terms: ['vex', 'vex 3', 'vex 4', 'vex 5', 'vex 6', 'vex 7', 'vex 8'],
  },
  {
    id: 'stardew',
    kind: 'franchise',
    label: 'Stardew Valley',
    terms: ['stardew', 'stardew valley', 'farming sim'],
  },
  {
    id: 'osu',
    kind: 'franchise',
    label: 'osu!',
    terms: ['osu', 'osumania', 'osu mania', 'beatmap'],
  },
  {
    id: 'tetris-music-ncs',
    kind: 'franchise',
    label: 'NCS',
    terms: ['ncs', 'nocopyrightsounds', 'no copyright sounds', 'alan walker', 'elektronomia', 'tobu', 'deaf kev', 'cartoon on and on'],
  },

  // ---- Genre / Vibe Semantic Clusters ----
  {
    id: 'genre-shooter',
    kind: 'genre',
    label: 'Shooter',
    terms: ['fps', 'shooter', 'shoot', 'shooting', 'gun', 'guns', 'sniper', 'battle royale', 'br', 'war', 'csgo', 'cs', 'valorant', 'cod', 'call of duty', 'fortnite', 'paintball'],
  },
  {
    id: 'genre-racing',
    kind: 'genre',
    label: 'Racing',
    terms: ['racing', 'race', 'car', 'cars', 'driving', 'drive', 'drift', 'drifting', 'speed', 'rally', 'stunt', 'f1', 'formula', 'highway', 'truck', 'parking'],
  },
  {
    id: 'genre-horror',
    kind: 'genre',
    label: 'Horror',
    terms: ['horror', 'scary', 'spooky', 'creepy', 'terror', 'zombie', 'zombies', 'haunted', 'nightmare', 'ghost', 'backrooms', 'slenderman', 'slender', 'survival horror'],
  },
  {
    id: 'genre-sports',
    kind: 'genre',
    label: 'Sports',
    terms: ['sports', 'sport', 'soccer', 'football', 'nfl', 'basketball', 'nba', 'baseball', 'mlb', 'tennis', 'golf', 'volleyball', 'hockey', 'boxing', 'wrestling', 'pool', 'billiards', 'bowling', 'skate', 'skateboard'],
  },
  {
    id: 'genre-platformer',
    kind: 'genre',
    label: 'Platformer',
    terms: ['platformer', 'platform', 'parkour', 'jump', 'jumping', 'side scroller', 'obby', 'runner', 'endless runner'],
  },
  {
    id: 'genre-puzzle',
    kind: 'genre',
    label: 'Puzzle',
    terms: ['puzzle', 'brain', 'logic', 'riddle', 'quiz', 'trivia', 'maze', 'match 3', 'mahjong', 'escape', 'memory', 'physics'],
  },
  {
    id: 'genre-strategy',
    kind: 'genre',
    label: 'Strategy',
    terms: ['strategy', 'tower defense', 'td', 'idle', 'clicker', 'tycoon', 'sim', 'simulator', 'card', 'cards', 'board', 'board game', 'management', 'economy', 'empire'],
  },
  {
    id: 'genre-retro',
    kind: 'genre',
    label: 'Retro',
    terms: ['retro', 'arcade', 'classic', 'old', 'old school', 'vintage', 'pixel', '8bit', '16bit', 'nes', 'snes', 'gba', 'n64', 'flash', 'atari', 'sega'],
  },
  {
    id: 'genre-music',
    kind: 'genre',
    label: 'Music & Rhythm',
    terms: ['rhythm', 'beat', 'beats', 'music', 'piano', 'guitar', 'song', 'lofi', 'lo fi', 'ost', 'soundtrack', 'radio', 'chill', 'electronic', 'edm', 'dubstep', 'phonk', 'synthwave', 'hiphop', 'hip hop', 'rap'],
  },
  {
    id: 'genre-multiplayer',
    kind: 'genre',
    label: 'Multiplayer',
    terms: ['multiplayer', '2 player', 'two player', '2p', 'coop', 'co op', 'pvp', 'local multiplayer', 'party'],
  },
];

// ---- Text Processing & Normalization ----

export function normalizeText(raw: string): string {
  if (!raw) return '';
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!cleaned) return '';

  // Convert standalone Roman numerals (ii, iii, iv, etc.) into digits
  const parts = cleaned.split(/\s+/);
  for (let i = 0; i < parts.length; i++) {
    const mapped = ROMAN_TO_DIGIT[parts[i]];
    if (mapped) parts[i] = mapped;
  }
  return parts.join(' ');
}

export function collapseRepeats(token: string, aggressive = false): string {
  if (aggressive) {
    return token.replace(/(.)\1+/g, '$1');
  }
  return token.replace(/(.)\1{2,}/g, '$1');
}

export function tokenize(normalized: string): string[] {
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

/**
 * Compact English-friendly phonetic skeleton tuned for game & music names.
 * Maps homophones: cookie/kookie -> kk, clicker/kliker -> klkr, geometry/geomtree -> jmtr,
 * pizza/piza -> ps, school/skool -> skl.
 */
export function phoneticKey(rawToken: string): string {
  let s = collapseRepeats(rawToken.toLowerCase());
  if (s.length <= 2) return s;

  s = s
    .replace(/^kn/, 'n')
    .replace(/^gn/, 'n')
    .replace(/^wr/, 'r')
    .replace(/^ps/, 's')
    .replace(/^pt/, 't')
    .replace(/^wh/, 'w')
    .replace(/^ph/, 'f')
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'k')
    .replace(/dg([eiy])/g, 'j$1')
    .replace(/sch/g, 'sk')
    .replace(/sh/g, 's')
    .replace(/ch/g, 'k')
    .replace(/th/g, 't')
    .replace(/gh/g, '')
    .replace(/c([eiy])/g, 's$1')
    .replace(/g([eiy])/g, 'j$1')
    .replace(/[cq]/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/v/g, 'f')
    .replace(/w/g, 'u')
    .replace(/y/g, 'i');

  const first = s[0];
  const rest = s.slice(1).replace(/[aeiou]/g, '');
  return (first + rest).replace(/(.)\1+/g, '$1');
}

/**
 * 32-bit character presence mask: a-z -> bits 0..25, digits 0-9 -> bits 26..31 (folded).
 * Used as an ultra-fast mathematical lower bound for edit distance, Dice overlap, and subsequence checks.
 */
function charMask(str: string): number {
  let mask = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 97 && code <= 122) {
      mask |= 1 << (code - 97);
    } else if (code >= 48 && code <= 57) {
      mask |= 1 << (26 + ((code - 48) % 6));
    }
  }
  return mask >>> 0;
}

function popcount32(v: number): number {
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export function buildTrigrams(str: string): Set<string> {
  const padded = str.length <= 2 ? str : ` ${str} `;
  const set = new Set<string>();
  const n = padded.length < 3 ? 2 : 3;
  if (padded.length < 2) {
    if (padded) set.add(padded);
    return set;
  }
  for (let i = 0; i <= padded.length - n; i++) {
    set.add(padded.slice(i, i + n));
  }
  return set;
}

export function diceSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const g of small) {
    if (large.has(g)) shared++;
  }
  return (2 * shared) / (a.size + b.size);
}

/**
 * Packs character n-grams (trigrams, or bigrams for len <= 2) into a sorted, deduplicated Uint32Array.
 * Pure integer comparison makes Dice similarity ~10x faster than Set<string> with zero GC churn.
 */
function buildTrigramHashes(str: string): Uint32Array {
  const len = str.length;
  if (len === 0) return new Uint32Array(0);
  const padded = len <= 2 ? str : ` ${str} `;
  const pLen = padded.length;
  const n = pLen < 3 ? 2 : 3;
  if (pLen < n) return new Uint32Array(0);
  const count = pLen - n + 1;
  const arr = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    if (n === 3) {
      arr[i] =
        (padded.charCodeAt(i) << 16) |
        (padded.charCodeAt(i + 1) << 8) |
        padded.charCodeAt(i + 2);
    } else {
      arr[i] = (padded.charCodeAt(i) << 8) | padded.charCodeAt(i + 1);
    }
  }
  arr.sort();
  // Deduplicate in place
  let write = 1;
  for (let read = 1; read < count; read++) {
    if (arr[read] !== arr[write - 1]) {
      arr[write++] = arr[read];
    }
  }
  return write === count ? arr : arr.subarray(0, write);
}

function diceSimilaritySorted(a: Uint32Array, b: Uint32Array): number {
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0 || lenB === 0) return 0;
  let ia = 0;
  let ib = 0;
  let shared = 0;
  while (ia < lenA && ib < lenB) {
    const va = a[ia];
    const vb = b[ib];
    if (va === vb) {
      shared++;
      ia++;
      ib++;
    } else if (va < vb) {
      ia++;
    } else {
      ib++;
    }
  }
  return (2 * shared) / (lenA + lenB);
}

// Reusable rolling row buffers eliminate ~18,000 typed-array allocations per keystroke.
let dlBuf0 = new Int16Array(64);
let dlBuf1 = new Int16Array(64);
let dlBuf2 = new Int16Array(64);

function ensureDlBuffers(width: number): void {
  if (dlBuf0.length < width) {
    const nextSize = Math.max(width, dlBuf0.length * 2);
    dlBuf0 = new Int16Array(nextSize);
    dlBuf1 = new Int16Array(nextSize);
    dlBuf2 = new Int16Array(nextSize);
  }
}

/**
 * Optimal String Alignment Damerau-Levenshtein distance with early cutoff & zero heap allocation.
 * Counts insertions, deletions, substitutions, and adjacent transpositions as cost 1.
 */
export function damerauLevenshtein(a: string, b: string, maxDist: number): number {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  const width = lenB + 1;
  ensureDlBuffers(width);
  let prev2 = dlBuf0;
  let prev = dlBuf1;
  let curr = dlBuf2;

  for (let j = 0; j <= lenB; j++) prev[j] = j;

  for (let i = 1; i <= lenA; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    const caPrev = i > 1 ? a.charCodeAt(i - 2) : 0;

    for (let j = 1; j <= lenB; j++) {
      const cb = b.charCodeAt(j - 1);
      const cost = ca === cb ? 0 : 1;
      let val = prev[j - 1] + cost;
      const del = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      if (del < val) val = del;
      if (ins < val) val = ins;
      if (
        i > 1 &&
        j > 1 &&
        ca === b.charCodeAt(j - 2) &&
        caPrev === cb
      ) {
        const trans = prev2[j - 2] + 1;
        if (trans < val) val = trans;
      }
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (rowMin > maxDist) return maxDist + 1;

    const tmp = prev2;
    prev2 = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[lenB];
}

export function adaptiveMaxDist(len: number): number {
  if (len <= 2) return 0;
  if (len <= 5) return 1;
  if (len <= 9) return 2;
  return 3;
}

/**
 * Checks whether needle is an ordered character subsequence of haystack.
 * Returns normalized quality 0..1 (0 if not a subsequence).
 */
export function subsequenceScore(needle: string, haystack: string): number {
  if (!needle || !haystack || needle.length > haystack.length) return 0;
  if (needle.length < 3) return 0;
  let ni = 0;
  let consecutive = 0;
  let maxConsecutive = 0;
  let boundaryHits = 0;
  let firstIdx = -1;
  let lastIdx = -1;

  for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
    if (haystack[hi] === needle[ni]) {
      if (firstIdx === -1) firstIdx = hi;
      if (hi === lastIdx + 1) {
        consecutive++;
      } else {
        consecutive = 1;
      }
      if (consecutive > maxConsecutive) maxConsecutive = consecutive;
      if (hi === 0 || haystack[hi - 1] === ' ') boundaryHits++;
      lastIdx = hi;
      ni++;
    }
  }

  if (ni !== needle.length) return 0;
  const span = Math.max(1, lastIdx - firstIdx + 1);
  const density = needle.length / span;
  const runBonus = maxConsecutive / needle.length;
  const boundaryBonus = boundaryHits / needle.length;
  return Math.min(1, density * 0.45 + runBonus * 0.35 + boundaryBonus * 0.2);
}

// ---- Precompiled Alias Lookup Structures ----

interface CompiledAliasTerm {
  raw: string;
  padded: string;
  compact: string;
  len: number;
  mask: number;
}

interface CompiledAliasGroup {
  id: string;
  kind: 'franchise' | 'genre';
  label: string;
  normalizedTerms: string[];
  compactTerms: string[];
  compiledTerms: CompiledAliasTerm[];
  termSet: Set<string>;
}

const COMPILED_ALIAS_GROUPS: CompiledAliasGroup[] = ALIAS_GROUPS.map((g) => {
  const normTerms = Array.from(new Set(g.terms.map((t) => normalizeText(t)).filter(Boolean)));
  const compactTerms = Array.from(new Set(normTerms.map((t) => t.replace(/\s+/g, ''))));
  const compiledTerms: CompiledAliasTerm[] = normTerms.map((t) => {
    const compact = t.replace(/\s+/g, '');
    return {
      raw: t,
      padded: ` ${t} `,
      compact,
      len: t.length,
      mask: charMask(compact),
    };
  });
  return {
    id: g.id,
    kind: g.kind,
    label: g.label,
    normalizedTerms: normTerms,
    compactTerms,
    compiledTerms,
    termSet: new Set(normTerms),
  };
});

interface QueryAliasMatch {
  id: string;
  kind: 'franchise' | 'genre';
  label: string;
  exact: boolean; // false if matched via typo tolerance against alias term
  matchedTerm: string;
}

const EXACT_ALIAS_TERM_MAP = new Map<string, CompiledAliasGroup[]>();
const COMPACT_ALIAS_TERM_MAP = new Map<string, CompiledAliasGroup[]>();
const ALL_ALIAS_TERMS_FOR_FUZZY: Array<{
  term: string;
  compact: string;
  mask: number;
  group: CompiledAliasGroup;
}> = [];

for (const group of COMPILED_ALIAS_GROUPS) {
  for (const term of group.normalizedTerms) {
    const arr = EXACT_ALIAS_TERM_MAP.get(term);
    if (arr) {
      if (!arr.includes(group)) arr.push(group);
    } else {
      EXACT_ALIAS_TERM_MAP.set(term, [group]);
    }
    const compact = term.replace(/\s+/g, '');
    const carr = COMPACT_ALIAS_TERM_MAP.get(compact);
    if (carr) {
      if (!carr.includes(group)) carr.push(group);
    } else {
      COMPACT_ALIAS_TERM_MAP.set(compact, [group]);
    }
    if (compact.length >= 4) {
      ALL_ALIAS_TERMS_FOR_FUZZY.push({ term, compact, mask: charMask(compact), group });
    }
  }
}

function resolveQueryAliasMatches(
  qNorm: string,
  qCompact: string,
  qCompactMask: number,
  qTokens: string[]
): Map<string, QueryAliasMatch> {
  const matches = new Map<string, QueryAliasMatch>();

  const register = (group: CompiledAliasGroup, exact: boolean, matchedTerm: string) => {
    const existing = matches.get(group.id);
    if (!existing || (exact && !existing.exact)) {
      matches.set(group.id, {
        id: group.id,
        kind: group.kind,
        label: group.label,
        exact,
        matchedTerm,
      });
    }
  };

  // 1. Direct normalized full-query or compact-query hit
  for (const group of EXACT_ALIAS_TERM_MAP.get(qNorm) ?? []) {
    register(group, true, qNorm);
  }
  for (const group of COMPACT_ALIAS_TERM_MAP.get(qCompact) ?? []) {
    register(group, true, qCompact);
  }

  // 2. Also match repeat-collapsed query (e.g. "geometrrry dash" -> "geometry dash")
  const qCollapsed = qTokens.map((t) => collapseRepeats(t)).join(' ');
  if (qCollapsed !== qNorm) {
    for (const group of EXACT_ALIAS_TERM_MAP.get(qCollapsed) ?? []) {
      register(group, false, qCollapsed);
    }
  }

  // 3. Individual meaningful token alias hits (only when query has multiple tokens OR token len >= 3)
  for (const tok of qTokens) {
    if (STOP_WORDS.has(tok)) continue;
    if (qTokens.length === 1 && tok.length < 2) continue;
    for (const group of EXACT_ALIAS_TERM_MAP.get(tok) ?? []) {
      register(group, true, tok);
    }
    const tokCollapsed = collapseRepeats(tok);
    if (tokCollapsed !== tok) {
      for (const group of EXACT_ALIAS_TERM_MAP.get(tokCollapsed) ?? []) {
        register(group, false, tokCollapsed);
      }
    }
  }

  // 4. Typo-tolerant match against alias phrases/terms (e.g. "geomety dash" -> geometry-dash cluster!)
  if (matches.size === 0 && qCompact.length >= 4) {
    const maxDist = adaptiveMaxDist(qCompact.length);
    for (let i = 0; i < ALL_ALIAS_TERMS_FOR_FUZZY.length; i++) {
      const entry = ALL_ALIAS_TERMS_FOR_FUZZY[i];
      const lenDiff = Math.abs(entry.compact.length - qCompact.length);
      if (lenDiff > maxDist) continue;
      const effectiveMax = entry.compact.length <= 5 ? Math.min(1, maxDist) : maxDist;
      // Fast bitmask lower-bound reject
      if (
        popcount32(qCompactMask & ~entry.mask) > effectiveMax ||
        popcount32(entry.mask & ~qCompactMask) > effectiveMax
      ) {
        continue;
      }
      const dist = damerauLevenshtein(qCompact, entry.compact, effectiveMax);
      if (dist <= effectiveMax) {
        register(entry.group, false, entry.term);
      }
    }
  }

  return matches;
}

// ---- Pre-Indexed Item Representation ----

interface IndexedEntry<T> {
  item: T;
  rawTitle: string;
  normTitle: string;
  normTitlePadded: string;
  compactTitle: string;
  titleMask: number;
  titleTokens: string[];
  titleTokenMasks: number[];
  meaningfulTokens: string[];
  collapsedTokens: string[];
  phoneticTokens: string[];
  initialsFull: string;
  initialsMeaningful: string;
  titleTrigrams: Uint32Array;
  compactTrigrams: Uint32Array;

  normSecondary: string;
  secondaryTokens: string[];
  secondaryTokenMasks: number[];
  normTags: string[];
  tagTokens: string[];
  tagTokenMasks: number[];

  aliasGroupIds: Set<string>;
  popularity: number;
}

function computeItemAliasGroups(
  normTitle: string,
  normTitlePadded: string,
  compactTitle: string,
  titleMask: number,
  tagPhrasePadded: string,
  tagMask: number,
  titleTokenSet: Set<string>
): Set<string> {
  const matched = new Set<string>();
  const combinedMask = (titleMask | tagMask) >>> 0;

  for (let gi = 0; gi < COMPILED_ALIAS_GROUPS.length; gi++) {
    const group = COMPILED_ALIAS_GROUPS[gi];
    const terms = group.compiledTerms;
    const isGenre = group.kind === 'genre';

    for (let ti = 0; ti < terms.length; ti++) {
      const t = terms[ti];
      // Instant 1-cycle bitmask reject if neither title nor tags contain all chars of this alias term
      if ((t.mask & combinedMask) !== t.mask) continue;

      if (t.len <= 2) {
        if (titleTokenSet.has(t.raw) || normTitle === t.raw) {
          matched.add(group.id);
          break;
        }
        continue;
      }

      if (isGenre) {
        if (
          ((t.mask & tagMask) === t.mask && tagPhrasePadded.includes(t.padded)) ||
          ((t.mask & titleMask) === t.mask && normTitlePadded.includes(t.padded))
        ) {
          matched.add(group.id);
          break;
        }
      } else {
        if (
          normTitle === t.raw ||
          ((t.mask & titleMask) === t.mask &&
            (normTitlePadded.includes(t.padded) ||
              (t.len >= 6 && compactTitle.includes(t.compact)))) ||
          ((t.mask & tagMask) === t.mask && tagPhrasePadded.includes(t.padded))
        ) {
          matched.add(group.id);
          break;
        }
      }
    }
  }

  return matched;
}

function buildEntry<T>(item: T, getFields: (item: T) => SearchFields): IndexedEntry<T> {
  const fields = getFields(item);
  const rawTitle = fields.title;
  const normTitle = normalizeText(rawTitle);
  const normTitlePadded = ` ${normTitle} `;
  const compactTitle = normTitle.replace(/\s+/g, '');
  const titleMask = charMask(compactTitle);
  const titleTokens = tokenize(normTitle);
  const titleTokenSet = new Set(titleTokens);
  const meaningfulTokens = titleTokens.filter((t) => !STOP_WORDS.has(t));
  const effectiveTokens = meaningfulTokens.length > 0 ? meaningfulTokens : titleTokens;

  // Build initials both with and without stop words (e.g. "Five Nights at Freddy's" -> "fnaf" & "fnf")
  const initialsFull = titleTokens.map((t) => t[0]).join('');
  const initialsMeaningful = effectiveTokens.map((t) => t[0]).join('');

  const collapsedTokens = titleTokens.map((t) => collapseRepeats(t, true));
  const phoneticTokens = titleTokens.map((t) => phoneticKey(t));
  const titleTokenMasks = titleTokens.map((t) => charMask(t));

  const normSecondary = normalizeText(fields.secondary ?? '');
  const secondaryTokens = tokenize(normSecondary);
  const secondaryTokenMasks = secondaryTokens.map((t) => charMask(t));

  const normTags = (fields.tags ?? []).map((t) => normalizeText(t)).filter(Boolean);
  const tagTokens = Array.from(new Set(normTags.flatMap((t) => tokenize(t))));
  const tagTokenMasks = tagTokens.map((t) => charMask(t));
  const tagJoined = normTags.join(' ');
  const tagPhrasePadded = tagJoined ? ` ${tagJoined} ` : '';
  const tagMask = tagJoined ? charMask(tagJoined) : 0;

  const aliasGroupIds = computeItemAliasGroups(
    normTitle,
    normTitlePadded,
    compactTitle,
    titleMask,
    tagPhrasePadded,
    tagMask,
    titleTokenSet
  );

  return {
    item,
    rawTitle,
    normTitle,
    normTitlePadded,
    compactTitle,
    titleMask,
    titleTokens,
    titleTokenMasks,
    meaningfulTokens: effectiveTokens,
    collapsedTokens,
    phoneticTokens,
    initialsFull,
    initialsMeaningful,
    titleTrigrams: buildTrigramHashes(normTitle),
    compactTrigrams: buildTrigramHashes(compactTitle),
    normSecondary,
    secondaryTokens,
    secondaryTokenMasks,
    normTags,
    tagTokens,
    tagTokenMasks,
    aliasGroupIds,
    popularity: fields.popularity ?? 0,
  };
}

interface ArrayCache<T> {
  length: number;
  byKey: Map<string, IndexedEntry<T>[]>;
}

const INDEX_CACHE = new WeakMap<readonly unknown[], ArrayCache<unknown>>();

function getOrBuildIndex<T>(
  items: readonly T[],
  getFields: (item: T) => SearchFields,
  cacheKey = 'default'
): IndexedEntry<T>[] {
  let cache = INDEX_CACHE.get(items) as ArrayCache<T> | undefined;
  if (!cache || cache.length !== items.length) {
    cache = { length: items.length, byKey: new Map() };
    INDEX_CACHE.set(items, cache as ArrayCache<unknown>);
  }
  const existing = cache.byKey.get(cacheKey);
  if (existing) return existing;

  const built = items.map((item) => buildEntry(item, getFields));
  cache.byKey.set(cacheKey, built);
  return built;
}

// ---- Token-Level Scoring ----

interface PreparedQueryToken {
  tok: string;
  len: number;
  collapsed: string;
  wordAlt: string | undefined;
  phon: string;
  mask: number;
  firstCharCode: number;
}

function prepareQueryTokens(tokens: string[]): PreparedQueryToken[] {
  const out: PreparedQueryToken[] = new Array(tokens.length);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    out[i] = {
      tok,
      len: tok.length,
      collapsed: collapseRepeats(tok, true),
      wordAlt: DIGIT_TO_WORD[tok],
      phon: tok.length >= 4 ? phoneticKey(tok) : '',
      mask: charMask(tok),
      firstCharCode: tok.charCodeAt(0),
    };
  }
  return out;
}

// Kind codes: 0 none, 1 exact, 2 prefix, 3 collapsed, 4 substring, 5 typo, 6 phonetic, 7 tag, 8 secondary
const TK_NONE = 0;
const TK_EXACT = 1;
const TK_PREFIX = 2;
const TK_COLLAPSED = 3;
const TK_SUBSTRING = 4;
const TK_TYPO = 5;
const TK_PHONETIC = 6;
const TK_TAG = 7;
const TK_SECONDARY = 8;

// Shared result slot avoids allocating a { score, kind } object per token per item.
let matchOutScore = 0;
let matchOutKind = TK_NONE;

function matchSingleToken(
  pq: PreparedQueryToken,
  entry: IndexedEntry<unknown>,
  isSingleTokenQuery: boolean
): void {
  const qTok = pq.tok;
  const qLen = pq.len;
  const qCollapsed = pq.collapsed;
  const qWordAlt = pq.wordAlt;
  const qPhon = pq.phon;
  const qMask = pq.mask;
  const qFirst = pq.firstCharCode;

  let bestScore = 0;
  let bestKind = TK_NONE;

  const titleTokens = entry.titleTokens;
  const titleMasks = entry.titleTokenMasks;
  const tCount = titleTokens.length;

  for (let i = 0; i < tCount; i++) {
    const tTok = titleTokens[i];
    if (tTok === qTok || (qWordAlt !== undefined && tTok === qWordAlt)) {
      matchOutScore = 100;
      matchOutKind = TK_EXACT;
      return;
    }
    const tLen = tTok.length;
    if (tLen >= qLen && tTok.startsWith(qTok) && (qLen >= 2 || tCount > 1)) {
      const s = 72 + Math.round((qLen / tLen) * 18);
      if (s > bestScore) {
        bestScore = s;
        bestKind = TK_PREFIX;
      }
      continue;
    }
    // Repeat-collapsed match (e.g. "ovoo" -> "ovo", "slooope" -> "slope", "coockie" -> "cookie")
    if (qCollapsed.length >= 2 && entry.collapsedTokens[i] === qCollapsed) {
      if (84 > bestScore) {
        bestScore = 84;
        bestKind = TK_COLLAPSED;
      }
      continue;
    }
    // Substring match inside a longer title token (e.g. "dash" in "dashers", "craft" in "minecraft")
    const tMask = titleMasks[i];
    if (qLen >= 3 && tLen > qLen && (qMask & tMask) === qMask && tTok.includes(qTok)) {
      const s = 62 + Math.round((qLen / tLen) * 18);
      if (s > bestScore) {
        bestScore = s;
        bestKind = TK_SUBSTRING;
      }
      continue;
    }
    // Damerau-Levenshtein typo tolerance with bitmask lower-bound early reject
    if (qLen >= 3 && tLen >= 3) {
      const maxLen = qLen >= tLen ? qLen : tLen;
      const minLen = qLen <= tLen ? qLen : tLen;
      let maxDist = adaptiveMaxDist(maxLen);
      if (maxLen <= 3) {
        if (qFirst !== tTok.charCodeAt(0) && qLen !== tLen) {
          maxDist = 0;
        } else {
          maxDist = 1;
        }
      } else if (isSingleTokenQuery && maxLen === 4) {
        maxDist = 1;
      }

      if (maxDist > 0 && maxLen - minLen <= maxDist) {
        if (
          popcount32(qMask & ~tMask) <= maxDist &&
          popcount32(tMask & ~qMask) <= maxDist
        ) {
          const dist = damerauLevenshtein(qTok, tTok, maxDist);
          if (dist <= maxDist) {
            const quality = 1 - dist / Math.max(maxLen, minLen + 1);
            const firstCharBonus = qFirst === tTok.charCodeAt(0) ? 6 : 0;
            const s = Math.round(52 + quality * 28 + firstCharBonus);
            if (s > bestScore) {
              bestScore = s;
              bestKind = TK_TYPO;
            }
            continue;
          }
        }
      }

      // Prefix-typo for partial typing with a typo (e.g. "geomety" against "geometry")
      if (qLen >= 5 && tLen > qLen && bestScore < 60 && popcount32(qMask & ~tMask) <= 1) {
        const dist = damerauLevenshtein(qTok, tTok.slice(0, qLen), 1);
        if (dist <= 1) {
          bestScore = 60;
          bestKind = TK_TYPO;
          continue;
        }
      }
    }
    // Phonetic skeleton match (e.g. "kookie" -> "cookie", "geomtree" -> "geometry")
    if (qPhon && tLen >= 4 && qPhon.length >= 2 && bestScore < 68) {
      if (entry.phoneticTokens[i] === qPhon) {
        const lenRatio = (qLen <= tLen ? qLen : tLen) / (qLen >= tLen ? qLen : tLen);
        if (lenRatio >= 0.62) {
          const s = 56 + Math.round(lenRatio * 12);
          if (s > bestScore) {
            bestScore = s;
            bestKind = TK_PHONETIC;
          }
          continue;
        }
      }
    }
  }

  // Secondary (author / artist) & Tags (genre / category / subgenre)
  if (bestScore < 58) {
    const tagTokens = entry.tagTokens;
    const tagMasks = entry.tagTokenMasks;
    for (let i = 0; i < tagTokens.length; i++) {
      const tag = tagTokens[i];
      if (tag === qTok) {
        bestScore = 58;
        bestKind = TK_TAG;
        break;
      }
      if (qLen >= 3 && tag.startsWith(qTok)) {
        if (48 > bestScore) {
          bestScore = 48;
          bestKind = TK_TAG;
        }
      } else if (
        qLen >= 4 &&
        bestScore < 40 &&
        Math.abs(tag.length - qLen) <= 1 &&
        popcount32(qMask & ~tagMasks[i]) <= 1 &&
        popcount32(tagMasks[i] & ~qMask) <= 1 &&
        damerauLevenshtein(qTok, tag, 1) <= 1
      ) {
        bestScore = 40;
        bestKind = TK_TAG;
      }
    }
  }

  if (bestScore < 54) {
    const secTokens = entry.secondaryTokens;
    const secMasks = entry.secondaryTokenMasks;
    for (let i = 0; i < secTokens.length; i++) {
      const sec = secTokens[i];
      if (sec === qTok) {
        bestScore = 54;
        bestKind = TK_SECONDARY;
        break;
      }
      if (qLen >= 3 && sec.startsWith(qTok)) {
        if (44 > bestScore) {
          bestScore = 44;
          bestKind = TK_SECONDARY;
        }
      } else if (
        qLen >= 4 &&
        bestScore < 38 &&
        Math.abs(sec.length - qLen) <= 1 &&
        popcount32(qMask & ~secMasks[i]) <= 1 &&
        popcount32(secMasks[i] & ~qMask) <= 1 &&
        damerauLevenshtein(qTok, sec, 1) <= 1
      ) {
        bestScore = 38;
        bestKind = TK_SECONDARY;
      }
    }
  }

  matchOutScore = bestScore;
  matchOutKind = bestKind;
}

// ---- Main Scoring Function ----

function scoreEntry<T>(
  entry: IndexedEntry<T>,
  qNorm: string,
  qNormPadded: string,
  qCompact: string,
  qCompactMask: number,
  qCompactPop: number,
  isSingleToken: boolean,
  preparedTokens: PreparedQueryToken[],
  qTrigrams: Uint32Array,
  qCompactTrigrams: Uint32Array,
  queryAliases: Map<string, QueryAliasMatch>,
  looserMode: boolean
): SearchResult<T> | null {
  let score = 0;
  let reason: MatchReason = 'fuzzy';
  let matchedAlias: string | undefined;

  const qCompactLen = qCompact.length;
  const popTie = (entry.popularity > 100 ? 100 : entry.popularity) * 0.25;

  // 1. Exact title / compact match
  if (entry.normTitle === qNorm) {
    return { item: entry.item, score: 1500 + popTie, reason: 'exact' };
  }
  if (qCompactLen >= 3 && entry.compactTitle === qCompact) {
    return { item: entry.item, score: 1420 + popTie, reason: 'exact' };
  }

  // 2. Title starts with query (or compact starts with compact query)
  if (entry.normTitle.startsWith(qNorm)) {
    const completeness = qNorm.length / Math.max(1, entry.normTitle.length);
    score = 1220 + completeness * 120 + popTie;
    reason = 'prefix';
  } else if (qCompactLen >= 3 && entry.compactTitle.startsWith(qCompact)) {
    const completeness = qCompactLen / Math.max(1, entry.compactTitle.length);
    score = 1140 + completeness * 100 + popTie;
    reason = 'prefix';
  }

  // 3. Exact acronym / initials match (e.g. "fnaf", "rb", "btd", "gd")
  if (
    qCompactLen >= 2 &&
    qCompactLen <= 7 &&
    entry.titleTokens.length >= 2 &&
    (entry.initialsFull === qCompact || entry.initialsMeaningful === qCompact)
  ) {
    const acScore = 1040 + (entry.initialsFull === qCompact ? 30 : 0) + popTie;
    if (acScore > score) {
      score = acScore;
      reason = 'acronym';
    }
  }

  // 4. Whole-word or phrase substring match in title (skip mid-word match for <= 2-char acronyms like "gd" matching "ragdoll"/"kingdom")
  if (score < 1000 && (qCompactMask & entry.titleMask) === qCompactMask) {
    if (entry.normTitle.includes(qNorm)) {
      const wholeWord = entry.normTitlePadded.includes(qNormPadded);
      if (wholeWord || qNorm.length >= 3) {
        const completeness = qNorm.length / Math.max(1, entry.normTitle.length);
        const phraseScore = (wholeWord ? 980 : 880) + completeness * 80 + popTie;
        if (phraseScore > score) {
          score = phraseScore;
          reason = 'phrase';
        }
      }
    } else if (qCompactLen >= 4 && entry.compactTitle.includes(qCompact)) {
      const completeness = qCompactLen / Math.max(1, entry.compactTitle.length);
      const compScore = 860 + completeness * 80 + popTie;
      if (compScore > score) {
        score = compScore;
        reason = 'phrase';
      }
    }
  }

  // 5. Exact phrase match in tags (subgenre/category) or secondary (artist/author)
  if (score < 850) {
    for (let i = 0; i < entry.normTags.length; i++) {
      const tag = entry.normTags[i];
      if (tag === qNorm) {
        const tagScore = 760 + popTie;
        if (tagScore > score) {
          score = tagScore;
          reason = 'genre';
        }
        break;
      }
      if (qNorm.length >= 3 && tag.includes(qNorm)) {
        const tagScore = 660 + (qNorm.length / tag.length) * 50 + popTie;
        if (tagScore > score) {
          score = tagScore;
          reason = 'genre';
        }
      }
    }
    if (entry.normSecondary) {
      if (entry.normSecondary === qNorm) {
        const secScore = 780 + popTie;
        if (secScore > score) {
          score = secScore;
          reason = 'author';
        }
      } else if (qNorm.length >= 3 && entry.normSecondary.includes(qNorm)) {
        const secScore = 680 + (qNorm.length / entry.normSecondary.length) * 50 + popTie;
        if (secScore > score) {
          score = secScore;
          reason = 'author';
        }
      }
    }
  }

  // 6. Alias / Franchise / Synonym cluster cross-linking
  if (queryAliases.size > 0 && entry.aliasGroupIds.size > 0) {
    let bestAliasScore = 0;
    let bestAliasLabel: string | undefined;
    let bestAliasReason: MatchReason = 'alias';
    for (const [groupId, qMatch] of queryAliases) {
      if (!entry.aliasGroupIds.has(groupId)) continue;
      const isFranchise = qMatch.kind === 'franchise';
      const isShortAcronym = qMatch.matchedTerm.length <= 3 && isFranchise;
      const aScore = isFranchise
        ? (qMatch.exact ? 790 : 710) + (isShortAcronym ? 250 : 0) + popTie
        : (qMatch.exact ? 520 : 470) + popTie;
      if (aScore > bestAliasScore) {
        bestAliasScore = aScore;
        bestAliasLabel = qMatch.label;
        bestAliasReason = isShortAcronym ? 'acronym' : isFranchise ? 'alias' : 'genre';
      }
    }
    if (bestAliasScore > score) {
      score = bestAliasScore;
      reason = bestAliasReason;
      matchedAlias = bestAliasLabel;
    }
  }

  // 7. Token-by-token matching (handles out-of-order tokens, partial prefixes, typos, phonetics, repeat-collapsing)
  const tokLen = preparedTokens.length;
  let matchedCount = 0;
  let tokenScoreSum = 0;
  let titleTokenHits = 0;
  let hasTypo = false;
  let hasPhonetic = false;
  let hasTagHit = false;
  let hasSecHit = false;

  const minRequired =
    looserMode && tokLen >= 2 ? Math.ceil(tokLen * 0.5) : tokLen;

  for (let i = 0; i < tokLen; i++) {
    // Early bailout when remaining tokens can no longer satisfy minRequired coverage
    if (matchedCount + (tokLen - i) < minRequired) break;
    matchSingleToken(preparedTokens[i], entry, isSingleToken);
    if (matchOutScore > 0) {
      matchedCount++;
      tokenScoreSum += matchOutScore;
      const k = matchOutKind;
      if (k >= TK_EXACT && k <= TK_PHONETIC) titleTokenHits++;
      if (k === TK_TYPO || k === TK_COLLAPSED) hasTypo = true;
      else if (k === TK_PHONETIC) hasPhonetic = true;
      else if (k === TK_TAG) hasTagHit = true;
      else if (k === TK_SECONDARY) hasSecHit = true;
    }
  }

  if (matchedCount >= minRequired && matchedCount > 0) {
    const coverage = matchedCount / tokLen;
    const avgTokenScore = tokenScoreSum / tokLen;
    let tokenBase = 0;
    let tokReason: MatchReason = 'phrase';

    if (coverage === 1 && titleTokenHits === tokLen) {
      if (!hasTypo && !hasPhonetic) {
        tokenBase = 760 + avgTokenScore * 2.2;
        tokReason = 'phrase';
      } else if (hasTypo && !hasPhonetic) {
        tokenBase = 580 + avgTokenScore * 2.2;
        tokReason = 'typo';
      } else if (hasPhonetic) {
        tokenBase = 530 + avgTokenScore * 2.0;
        tokReason = 'phonetic';
      }
    } else if (coverage === 1) {
      tokenBase = 480 + avgTokenScore * 1.8;
      tokReason = hasTagHit ? 'genre' : hasSecHit ? 'author' : hasTypo ? 'typo' : 'fuzzy';
    } else {
      tokenBase = 300 + coverage * 140 + avgTokenScore * 1.2;
      tokReason = hasTypo ? 'typo' : 'fuzzy';
    }

    const cLen = entry.compactTitle.length;
    const lenRatio =
      (qCompactLen <= cLen ? qCompactLen : cLen) /
      Math.max(1, qCompactLen >= cLen ? qCompactLen : cLen);
    const fullScore = tokenBase + lenRatio * 45 + popTie;

    if (fullScore > score) {
      score = fullScore;
      reason = tokReason;
      matchedAlias = undefined;
    }
  }

  // 8. Whole-title Damerau-Levenshtein fallback for mashed typos (e.g. "webdahsers", "coockiecliker", "geometerydash")
  if (score < 500 && qCompactLen >= 5) {
    const maxDist = Math.min(looserMode ? 4 : 3, Math.max(2, Math.floor(qCompactLen * 0.3)));
    const cLen = entry.compactTitle.length;
    if (
      Math.abs(qCompactLen - cLen) <= maxDist &&
      popcount32(qCompactMask & ~entry.titleMask) <= maxDist &&
      popcount32(entry.titleMask & ~qCompactMask) <= maxDist
    ) {
      const dist = damerauLevenshtein(qCompact, entry.compactTitle, maxDist);
      if (dist <= maxDist) {
        const sim = 1 - dist / Math.max(qCompactLen, cLen);
        const dlScore = 470 + sim * 220 + popTie;
        if (dlScore > score) {
          score = dlScore;
          reason = 'typo';
          matchedAlias = undefined;
        }
      }
    }
  }

  // 9. Packed integer trigram Dice similarity fallback for heavy typos or mashed phrases
  if (score < 420 && qCompactLen >= 4) {
    const sharedBits = popcount32(qCompactMask & entry.titleMask);
    if (sharedBits * 2 >= qCompactPop) {
      const titleSim = diceSimilaritySorted(qTrigrams, entry.titleTrigrams);
      const compactSim = diceSimilaritySorted(qCompactTrigrams, entry.compactTrigrams);
      const bestSim = titleSim >= compactSim ? titleSim : compactSim;
      const threshold = looserMode ? 0.42 : 0.56;
      if (bestSim >= threshold) {
        const ngScore = 300 + bestSim * 280 + popTie;
        if (ngScore > score) {
          score = ngScore;
          reason = 'fuzzy';
          matchedAlias = undefined;
        }
      }
    }
  }

  // 10. Ordered subsequence fallback (only when title contains ALL distinct query chars — 98% instant skip!)
  if (
    score < 320 &&
    qCompactLen >= 3 &&
    qCompactLen <= 8 &&
    (qCompactMask & entry.titleMask) === qCompactMask
  ) {
    const sub = subsequenceScore(qCompact, entry.normTitle);
    if (sub >= (looserMode ? 0.68 : 0.78)) {
      const subScore = 270 + sub * 140 + popTie;
      if (subScore > score) {
        score = subScore;
        reason = 'fuzzy';
        matchedAlias = undefined;
      }
    }
  }

  if (score <= 0) return null;
  return { item: entry.item, score, reason, matchedAlias };
}

// ---- Public Search API ----

export function searchItemsWithMeta<T>(
  items: readonly T[],
  rawQuery: string,
  getFields: (item: T) => SearchFields,
  options: SearchOptions = {}
): SearchResponse<T> {
  const qNorm = normalizeText(rawQuery);
  if (!qNorm) return { results: [], suggestion: null };

  const qNormPadded = ` ${qNorm} `;
  const qCompact = qNorm.replace(/\s+/g, '');
  const qCompactMask = charMask(qCompact);
  const qCompactPop = popcount32(qCompactMask);
  const qTokens = tokenize(qNorm);
  const qMeaningful = qTokens.filter((t) => !STOP_WORDS.has(t));
  const activeTokens = qMeaningful.length > 0 ? qMeaningful : qTokens;
  const preparedTokens = prepareQueryTokens(activeTokens);
  const isSingleToken = qTokens.length === 1;
  const qTrigrams = buildTrigramHashes(qNorm);
  const qCompactTrigrams = buildTrigramHashes(qCompact);
  const queryAliases = resolveQueryAliasMatches(qNorm, qCompact, qCompactMask, qTokens);

  const index = getOrBuildIndex(items, getFields, options.cacheKey);
  const minScore = options.minScore ?? 260;

  let results: SearchResult<T>[] = [];
  for (let i = 0; i < index.length; i++) {
    const hit = scoreEntry(
      index[i],
      qNorm,
      qNormPadded,
      qCompact,
      qCompactMask,
      qCompactPop,
      isSingleToken,
      preparedTokens,
      qTrigrams,
      qCompactTrigrams,
      queryAliases,
      false
    );
    if (hit && hit.score >= minScore) {
      results.push(hit);
    }
  }

  results.sort((a, b) => {
    const diff = b.score - a.score;
    return diff > 0.01 || diff < -0.01 ? diff : 0;
  });

  // Strict pruning when we have an exact/near-exact hit so unrelated weak fuzzy matches don't clutter results.
  // Alias/franchise hits (e.g. "Web Dashers" for "geometry dash") stay above 450 and are preserved.
  if (results.length > 1 && options.strictExactPruning !== false) {
    const top = results[0];
    if (top.reason === 'exact' && top.score >= 1400) {
      const floor = 450;
      results = results.filter(
        (r) =>
          r.reason === 'exact' ||
          r.reason === 'prefix' ||
          r.reason === 'phrase' ||
          r.reason === 'alias' ||
          r.reason === 'acronym' ||
          r.score >= floor
      );
    } else if (top.score >= 950) {
      const floor = 360;
      results = results.filter((r) => r.score >= floor);
    }
  }

  let suggestion: string | null = null;
  if (results.length > 0) {
    const top = results[0];
    const topTitle = getFields(top.item).title;
    const normTop = normalizeText(topTitle);
    if (
      normTop !== qNorm &&
      (top.reason === 'typo' || top.reason === 'phonetic' || top.reason === 'fuzzy')
    ) {
      suggestion = topTitle;
    }
  } else if (qCompact.length >= 4) {
    let bestLoose: SearchResult<T> | null = null;
    for (let i = 0; i < index.length; i++) {
      const hit = scoreEntry(
        index[i],
        qNorm,
        qNormPadded,
        qCompact,
        qCompactMask,
        qCompactPop,
        isSingleToken,
        preparedTokens,
        qTrigrams,
        qCompactTrigrams,
        queryAliases,
        true
      );
      if (hit && hit.score >= 380 && (!bestLoose || hit.score > bestLoose.score)) {
        bestLoose = hit;
      }
    }
    if (bestLoose) {
      suggestion = getFields(bestLoose.item).title;
    }
  }

  if (options.limit && results.length > options.limit) {
    results = results.slice(0, options.limit);
  }

  return { results, suggestion };
}

export function searchItems<T>(
  items: readonly T[],
  rawQuery: string,
  getFields: (item: T) => SearchFields,
  options: SearchOptions = {}
): SearchResult<T>[] {
  return searchItemsWithMeta(items, rawQuery, getFields, options).results;
}

/**
 * Returns segments indicating matched character ranges inside `text` for subtle highlight rendering.
 */
export function getHighlightSegments(
  text: string,
  rawQuery: string
): Array<{ text: string; match: boolean }> {
  const qNorm = normalizeText(rawQuery);
  if (!qNorm || !text) return [{ text, match: false }];

  const tokens = tokenize(qNorm).filter((t) => t.length >= 2);
  if (tokens.length === 0) return [{ text, match: false }];

  const escaped = Array.from(new Set([qNorm, ...tokens]))
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  const re = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(re).filter(Boolean);
  const lowerSet = new Set([qNorm, ...tokens]);

  return parts.map((part) => ({
    text: part,
    match: lowerSet.has(part.toLowerCase()),
  }));
}
