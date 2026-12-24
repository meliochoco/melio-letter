// ─────────────────────────────────────────────────────────────
//  바꾸기 쉬운 것들은 전부 이 파일에 있습니다.
//  그림·소리는 public/assets 안의 같은 이름 파일을 덮어써도 되고,
//  아래 목록의 file 값을 새 파일 이름으로 바꿔도 됩니다.
// ─────────────────────────────────────────────────────────────
const A = `${import.meta.env.BASE_URL}assets/`;

export const BRAND = {
  title: 'Melio Christmas Letter',
  intro: '올겨울, 마음을 한 장의 편지에 담아보세요.',
  made: 'Made by Melio',
};

/** [구경하기]가 여는 스마트스토어 주소. 맛마다 상품이 따로 있으면 아래 url 에 적고, 비워 두면 home 이 열립니다. */
export const SHOP = {
  home: 'https://smartstore.naver.com/meliochoco/products/13724301752',
  options: [
    { id: 'dark', name: '발로나 다크', photo: `${A}chocolate/dark.webp`, sub: [{ id: '70', name: '70%', note: '진하고 쌉싸름한', url: '' }, { id: '55', name: '55%', note: '부드럽고 달콤한', url: '' }] },
    { id: 'milk', name: '발로나 밀크', photo: `${A}chocolate/milk.webp`, url: '' },
  ],
  photos: [1, 2, 3, 4, 5].map((n) => `${A}chocolate/${n}.webp`),
};

export const ROOM = {
  still: (view, o) => `${A}room/${view}-${o}.webp`,
  fire: (view, o) => `${A}room/${view}-${o}-fire.webp`,
  mask: (view, o) => `${A}room/${view}-${o}-mask.webp`,
  // 시점이 이동하는 영상. 없는 조합은 부드러운 겹침으로 대신합니다.
  moves: { 'room>desk': (o) => `${A}room/room-desk-${o}.mp4`, 'desk>tree': (o) => `${A}room/desk-tree-${o}.mp4` },
  ratio: { p: 1080 / 2160, l: 2000 / 1250 },
};

export const SOUND = Object.fromEntries(['music', 'fire', 'paper', 'fold', 'sticker', 'peel', 'ribbon', 'wax', 'stamp', 'envelope', 'pen', 'chime'].map((n) => [n, `${A}sound/${n}.mp3`]));
export const VOLUME = { music: 0.5, fire: 0.16, sfx: 0.7 };

export const GRAIN = `${A}paper-grain.webp`;
const paper = (id, name) => ({ id, name, file: `${A}papers/${id}.svg` });
export const PAPERS = [paper('ivory', '아이보리'), paper('check', '레드 체크'), paper('tree', '작은 트리'), paper('flower', '앤티크 플라워'), paper('snow', '눈꽃'), paper('lined', '줄노트'), paper('dot', '도트'), paper('plain', '무지')];

const pat = (id, name, size = 240) => ({ id, name, size, file: `${A}patterns/${id}.svg` });
export const PATTERNS = [pat('burgundy-check', '버건디 체크', 260), pat('green-tartan', '초록 타탄', 300), pat('red-stripe', '빨간 스트라이프', 300), pat('cherry', '작은 체리'), pat('rose', '빈티지 장미', 300), pat('tree', '크리스마스트리', 270), pat('snowflake', '눈꽃', 270), pat('bow', '작은 리본'), pat('mushroom', '버섯', 280), pat('kraft', '크라프트지', 400), { id: 'solid', name: '단색' }];
export const ENVELOPE_COLORS = ['#70242B', '#263E32', '#F4E9D2', '#C5A167', '#C89389', '#513528', '#8FA3A8', '#2E3A50'];

export const FONTS = [
  { id: 'pen', name: '펜글씨', css: 'Nanum Pen Script', k: 1.12 },
  { id: 'melody', name: '하이멜로디', css: 'Hi Melody', k: 1.08 },
  { id: 'gaegu', name: '개구쟁이', css: 'Gaegu', k: 1 },
  { id: 'batang', name: '고운바탕', css: 'Gowun Batang', k: 0.86 },
  { id: 'myeongjo', name: '명조', css: 'Nanum Myeongjo', k: 0.86 },
];
export const INKS = ['#2b2522', '#243a5a', '#70242B', '#263E32', '#513528', '#8a5a2b', '#6a5a78'];
export const PENS = ['#2b2522', '#70242B', '#b8434a', '#263E32', '#C5A167', '#243a5a', '#C89389', '#fffaf0'];

export const EMOJI = ['🎀', '🍄', '🧸', '🍒', '🐈', '🎄', '⭐️', '🕯️', '💌', '🪽', '🍓', '🦢', '🥨', '❤️', '🪿', '🐿️', '❄️', '🍀'];
export const MELIO_STICKERS = [1, 2, 3, 4, 5].map((n) => ({ id: String(n), file: `${A}chocolate/${n}.webp` }));
export const STAMPS = ['mushroom', 'tree', 'cocoa', 'deer', 'mushrooms', 'tin'].map((id) => ({ id, file: `${A}stamps/${id}.webp` }));
export const MARKS = [{ id: 'postmark', w: 300, h: 148, file: `${A}stamps/postmark.webp` }, { id: 'withlove', w: 230, h: 97, file: `${A}stamps/withlove.webp` }];

export const RIBBONS = [{ id: 'satin', name: '새틴' }, { id: 'velvet', name: '벨벳' }, { id: 'check', name: '체크' }, { id: 'lace', name: '빈티지 레이스', color: '#f1e4ca' }, { id: 'twine', name: '내추럴 노끈', color: '#b08a58' }];
export const RIBBON_FILE = (id, part) => `${A}ribbon/${id}-${part}.webp`;
export const RIBBON_COLORS = ['#7d1f2a', '#23452f', '#C5A167', '#f1e4ca', '#C89389', '#513528', '#3a4a66', '#b08a58'];

export const WAXES = [{ id: 'burgundy', name: '버건디', c: '#7a1c28' }, { id: 'gold', name: '골드', c: '#b98a3e', metal: 1 }, { id: 'ivory', name: '아이보리', c: '#e6d6b6' }, { id: 'forest', name: '포레스트', c: '#28503a' }, { id: 'pink', name: '핑크', c: '#cf8f8c' }];
export const MOTIFS = [{ id: 'star', name: '별' }, { id: 'heart', name: '하트' }, { id: 'snow', name: '눈꽃' }, { id: 'mushroom', name: '버섯' }, { id: 'flower', name: '꽃' }, { id: 'initial', name: '이니셜' }];

/** 공유 저장소. .env 에 값이 없으면 "이 기기 안에서만 열리는 미리보기" 로 동작합니다. (README 참고) */
export const BACKEND = { url: (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, ''), key: import.meta.env.VITE_SUPABASE_ANON_KEY || '', kakao: import.meta.env.VITE_KAKAO_JS_KEY || '' };
export const KEEP_DAYS = [30, 90, 365];
