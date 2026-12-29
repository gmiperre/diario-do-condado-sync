/* Desenhos em pixel art das frutas e legumes usados no cartão "A semana de vocês".
   Cada desenho é montado em uma grade de 16x16 e vira SVG de retângulos. */

const N = 16;

const P = {
  leaf: '#5F8A46', leafD: '#456B34', leafL: '#7FA85C',
  stem: '#7A5A3A', stemD: '#5A4029',
  brown: '#9A7550', brownD: '#6E5236',
  red: '#C9543C', redD: '#9E3B29', redL: '#DE7561',
  pink: '#E28B77', pinkD: '#BE6754',
  orange: '#DE8A2B', orangeD: '#B3651A',
  yellow: '#E9C559', yellowD: '#C29C36',
  green: '#93B356', greenD: '#6C8B3C', lime: '#B4C766', pale: '#CBD9A2',
  purple: '#7E5E9C', purpleD: '#5C4275',
  blue: '#4C6FA6', blueD: '#34507A',
  cream: '#F0E4C9', creamD: '#D3C3A0',
  white: '#F8F4E9', palePink: '#EDA99B', pinkRed: '#D2705F',
};

function grid() {
  return Array.from({ length: N }, () => Array(N).fill(null));
}

function set(g, x, y, color) {
  if (x < 0 || y < 0 || x >= N || y >= N) return;
  g[Math.round(y)][Math.round(x)] = color;
}

function ell(g, cx, cy, rx, ry, color) {
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) set(g, x, y, color);
    }
  }
}

function dot(g, x, y, color) { set(g, x, y, color); }

function leaf(g, x, y, color = P.leaf, dark = P.leafD) {
  dot(g, x, y, color);
  dot(g, x + 1, y, color);
  dot(g, x, y + 1, color);
  dot(g, x + 1, y + 1, dark);
}

/* ---------- desenhos ---------- */

const ART = {
  poppy: (g) => {
    ell(g, 8, 8.5, 0.9, 0.9, P.brownD);
    dot(g, 7, 7, P.brown);
  },
  sesame: (g) => {
    ell(g, 8, 8.5, 1.2, 1.6, P.creamD);
    dot(g, 8, 7, P.cream);
    dot(g, 8, 8, P.cream);
  },
  lentil: (g) => {
    ell(g, 8, 8.5, 2.0, 1.6, '#8E7B4E');
    ell(g, 8, 8.5, 1.2, 0.8, '#A99560');
  },
  blueberry: (g) => {
    ell(g, 8, 9, 3.4, 3.2, P.blue);
    ell(g, 7.2, 8.2, 1.6, 1.4, '#5C80B6');
    dot(g, 8, 6, P.blueD); dot(g, 7, 6, P.blueD); dot(g, 9, 6, P.blueD);
    dot(g, 8, 5, P.blueD);
  },
  raspberry: (g) => {
    ell(g, 8, 9.5, 3.4, 3.2, P.pinkRed);
    for (const [x, y] of [[6, 8], [9, 8], [7, 10], [10, 10], [8, 11], [6, 11], [9, 12], [11, 8], [8, 8]]) dot(g, x, y, '#B8534A');
    ell(g, 8, 6.4, 2.0, 1.0, P.leafD);
    dot(g, 8, 5, P.stem);
  },
  grape: (g) => {
    ell(g, 5.5, 10, 1.7, 1.6, P.purple);
    ell(g, 8.5, 10, 1.7, 1.6, P.purpleD);
    ell(g, 11.5, 10, 1.7, 1.6, P.purple);
    ell(g, 7, 7.4, 1.7, 1.6, P.purpleD);
    ell(g, 10, 7.4, 1.7, 1.6, P.purple);
    ell(g, 8.5, 5, 1.7, 1.6, P.purple);
    dot(g, 8, 3, P.stem); dot(g, 9, 3, P.leaf);
  },
  strawberry: (g) => {
    ell(g, 8, 8.5, 3.6, 3.0, P.red);
    for (let y = 11; y < 14; y++) for (let x = 8 - (13 - y); x <= 8 + (13 - y); x++) set(g, x, y, P.red);
    for (const [x, y] of [[6, 7], [9, 7], [7, 9], [10, 9], [8, 11], [6, 10], [10, 7]]) dot(g, x, y, P.cream);
    ell(g, 8, 5.6, 2.4, 0.9, P.leafD);
    dot(g, 8, 4, P.stem); dot(g, 6, 5, P.leaf); dot(g, 10, 5, P.leaf);
  },
  fig: (g) => {
    ell(g, 8, 9, 3.0, 3.4, P.purple);
    ell(g, 8, 8, 2.0, 2.2, '#9375AE');
    for (let y = 5; y < 8; y++) for (let x = 7; x <= 8; x++) set(g, x, y, P.purpleD);
    dot(g, 8, 3, P.stem); dot(g, 9, 4, P.leaf);
  },
  lemon: (g) => {
    ell(g, 8, 8.5, 4.6, 3.0, P.yellow);
    dot(g, 2, 8, P.yellowD); dot(g, 13, 9, P.yellowD);
    ell(g, 7.2, 7.6, 2.2, 1.2, '#F2D97E');
    leaf(g, 10, 4);
  },
  peach: (g) => {
    ell(g, 8, 8.8, 3.8, 3.6, P.pink);
    ell(g, 7, 8.2, 2.2, 2.0, '#EDB2A2');
    for (let y = 6; y < 13; y++) { dot(g, 8, y, P.pinkD); if (y > 8) dot(g, 9, y, '#F0BEAF'); }
    dot(g, 8, 4, P.stem); leaf(g, 9, 4);
  },
  apple: (g) => {
    ell(g, 8, 9, 3.8, 3.4, P.red);
    ell(g, 6.6, 8, 1.6, 1.4, P.redL);
    for (let y = 5; y < 7; y++) dot(g, 8, y, P.redD);
    dot(g, 8, 3, P.stem); dot(g, 8, 4, P.stem); leaf(g, 9, 3);
  },
  avocado: (g) => {
    ell(g, 8, 6.0, 2.6, 2.4, P.greenD);
    ell(g, 8, 10.2, 3.8, 3.4, P.greenD);
    ell(g, 8, 9.8, 2.9, 2.6, '#DCE6B4');
    ell(g, 8, 10.2, 1.9, 1.8, P.brownD);
    ell(g, 7.2, 9.4, 0.8, 0.7, P.brown);
    dot(g, 8, 3, P.stem);
  },
  pear: (g) => {
    ell(g, 8, 5.6, 2.2, 2.0, P.lime);
    ell(g, 8, 10, 3.4, 3.2, P.lime);
    ell(g, 6.8, 9.4, 1.4, 1.6, '#CDDB92');
    dot(g, 8, 3, P.stem); leaf(g, 9, 3);
  },
  pepper: (g) => {
    ell(g, 6.4, 9.6, 2.8, 3.0, P.red);
    ell(g, 9.6, 9.6, 2.8, 3.0, P.red);
    ell(g, 8, 9.2, 2.4, 3.0, P.redL);
    dot(g, 8, 11, P.redD); dot(g, 8, 12, P.redD);
    for (let x = 6; x <= 10; x++) dot(g, x, 5, P.leafD);
    dot(g, 8, 4, P.stem); dot(g, 8, 3, P.stem);
  },
  mango: (g) => {
    ell(g, 8, 9, 3.8, 3.6, P.orange);
    ell(g, 6.6, 7.6, 2.0, 1.6, '#E8A24A');
    ell(g, 9.6, 10.4, 1.6, 1.4, P.orangeD);
    dot(g, 8, 4, P.stem); leaf(g, 9, 4);
  },
  banana: (g) => {
    // meia-lua: arco externo menos o interno
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const ox = x + 0.5 - 8, oy = y + 0.5 - 2.5;
        const ix = x + 0.5 - 8, iy = y + 0.5 - 0.6;
        const outer = ox * ox / (5.6 * 5.6) + oy * oy / (7.4 * 7.4) <= 1;
        const inner = ix * ix / (3.6 * 3.6) + iy * iy / (6.2 * 6.2) <= 1;
        if (outer && !inner) set(g, x, y, P.yellow);
      }
    }
    for (let x = 0; x < N; x++) if (g[12][x]) set(g, x, 12, P.yellowD);
    dot(g, 3, 5, P.stemD); dot(g, 12, 5, P.stemD);
    for (let x = 4; x < 12; x++) if (g[8][x]) set(g, x, 8, '#F4DA84');
  },
  carrot: (g) => {
    for (let i = 0; i < 8; i++) {
      const y = 6 + i;
      const half = Math.max(0, Math.round((8 - i) / 2));
      for (let x = 8 - half; x <= 8 + half; x++) set(g, x, y, i < 4 ? P.orange : P.orangeD);
    }
    dot(g, 8, 13, P.orangeD);
    for (const [x, y] of [[7, 2], [8, 1], [9, 2], [6, 3], [10, 3]]) dot(g, x, y, P.leaf);
    for (const [x, y] of [[7, 3], [8, 2], [9, 3], [8, 4], [7, 4], [9, 4]]) dot(g, x, y, P.leafD);
  },
  papaya: (g) => {
    ell(g, 8, 9, 3.0, 4.4, P.orange);
    ell(g, 7.2, 9, 1.4, 3.0, '#EDA04A');
    ell(g, 8, 5.4, 2.4, 1.4, P.leafD);
    dot(g, 8, 4, P.stem);
  },
  grapefruit: (g) => {
    ell(g, 8, 8.6, 4.2, 3.8, P.pinkRed);
    ell(g, 8, 8.6, 3.2, 2.8, P.palePink);
    for (const [x, y] of [[8, 6], [8, 7], [8, 9], [8, 10], [6, 8], [10, 8], [7, 7], [9, 9]]) dot(g, x, y, '#F2C4B8');
    dot(g, 12, 5, P.leaf); dot(g, 13, 5, P.leafD);
  },
  corn: (g) => {
    ell(g, 8, 8.6, 2.6, 4.4, P.yellow);
    for (let y = 5; y < 13; y += 2) for (let x = 6; x <= 10; x++) dot(g, x, y, P.yellowD);
    for (let y = 6; y < 13; y += 2) for (let x = 7; x <= 9; x++) dot(g, x, y, P.yellowD);
    for (let y = 5; y < 13; y++) { dot(g, 5, y, P.leafD); dot(g, 11, y, P.leafD); }
    for (let y = 11; y < 14; y++) { dot(g, 5, y, P.leaf); dot(g, 11, y, P.leaf); }
  },
  turnip: (g) => {
    ell(g, 8, 10, 3.4, 2.8, P.white);
    ell(g, 8, 6.6, 2.6, 1.6, P.purple);
    ell(g, 8, 6.2, 1.4, 0.8, P.purpleD);
    for (const [x, y] of [[8, 2], [7, 3], [9, 3], [6, 4], [10, 4]]) dot(g, x, y, P.leaf);
    dot(g, 8, 4, P.leafD); dot(g, 7, 4, P.leafD); dot(g, 9, 4, P.leafD);
  },
  onion: (g) => {
    ell(g, 8, 9.6, 3.4, 2.8, P.brown);
    ell(g, 7.2, 9, 1.4, 1.6, '#B98F63');
    for (const x of [6, 8, 10]) { dot(g, x, 7, P.brownD); dot(g, x, 8, P.brownD); dot(g, x, 11, P.brownD); }
    dot(g, 8, 6, P.leafD); dot(g, 8, 5, P.leaf); dot(g, 7, 4, P.leaf); dot(g, 9, 4, P.leaf);
  },
  cauliflower: (g) => {
    ell(g, 8, 7.6, 3.4, 2.6, P.cream);
    ell(g, 6, 9, 1.8, 1.6, P.cream);
    ell(g, 10, 9, 1.8, 1.6, P.cream);
    ell(g, 8, 9.6, 2.0, 1.6, P.creamD);
    for (const [x, y] of [[6, 6], [9, 6], [8, 8]]) dot(g, x, y, P.creamD);
    for (let x = 4; x < 12; x++) { dot(g, x, 12, P.leafD); dot(g, x, 11, P.leaf); }
    dot(g, 3, 12, P.leaf); dot(g, 12, 12, P.leaf);
  },
  eggplant: (g) => {
    ell(g, 8, 9.6, 3.2, 3.6, P.purple);
    ell(g, 6.8, 9, 1.2, 2.0, '#9A7BB6');
    ell(g, 8, 5.4, 2.6, 1.2, P.leafD);
    dot(g, 8, 3, P.leaf); dot(g, 8, 4, P.leafD);
  },
  pumpkin: (g) => {
    ell(g, 8, 9, 4.4, 3.4, P.orange);
    for (const x of [5, 8, 11]) for (let y = 6; y < 13; y++) dot(g, x, y, P.orangeD);
    ell(g, 6, 8, 1.0, 2.0, '#EDA04A');
    dot(g, 8, 4, P.stem); dot(g, 8, 5, P.stem); dot(g, 9, 4, P.stemD);
  },
  cabbage: (g) => {
    ell(g, 8, 9, 4.2, 3.6, P.green);
    ell(g, 8, 9, 2.8, 2.4, P.leafL);
    for (const [x, y] of [[5, 7], [11, 7], [6, 11], [10, 11]]) dot(g, x, y, P.greenD);
    for (let x = 6; x <= 10; x++) dot(g, x, 9, P.greenD);
    dot(g, 8, 5, P.leafL);
  },
  coconut: (g) => {
    ell(g, 8, 9, 3.8, 3.6, P.brown);
    ell(g, 7, 8, 1.6, 1.4, '#B08A62');
    for (const [x, y] of [[7, 7], [9, 7], [8, 9]]) dot(g, x, y, P.brownD);
    for (const [x, y] of [[5, 10], [11, 10], [8, 12]]) dot(g, x, y, P.brownD);
  },
  squash: (g) => {
    ell(g, 8, 9, 4.0, 3.2, P.orange);
    ell(g, 8, 6.4, 2.4, 1.4, P.greenD);
    for (const x of [6, 8, 10]) for (let y = 7; y < 12; y++) dot(g, x, y, P.orangeD);
    dot(g, 8, 4, P.stem);
  },
  pineapple: (g) => {
    ell(g, 8, 10, 3.4, 3.4, P.yellow);
    for (let y = 7; y < 14; y++) for (let x = 5; x <= 11; x++) if (g[y][x] && (x + y) % 2 === 0) set(g, x, y, P.yellowD);
    for (const [x, y] of [[8, 1], [7, 2], [9, 2], [8, 2], [6, 3], [8, 3], [10, 3], [7, 4], [9, 4], [5, 4], [11, 4]]) dot(g, x, y, P.leaf);
    dot(g, 8, 4, P.leafD); dot(g, 8, 5, P.leafD); dot(g, 7, 5, P.leafD); dot(g, 9, 5, P.leafD);
  },
  melon: (g) => {
    ell(g, 8, 9, 4.2, 3.8, P.lime);
    for (let y = 6; y < 13; y++) for (let x = 4; x < 13; x++) if ((x + y) % 3 === 0 && g[y][x]) set(g, x, y, P.pale);
    dot(g, 8, 4, P.stem); dot(g, 9, 4, P.leaf);
  },
  honeydew: (g) => {
    ell(g, 8, 9, 4.2, 3.8, P.pale);
    ell(g, 6.6, 8, 1.6, 1.4, '#DCE8B8');
    dot(g, 8, 4, P.stem);
  },
  romaine: (g) => {
    ell(g, 8, 8, 2.6, 4.6, P.green);
    ell(g, 8, 8.4, 1.4, 3.4, P.leafL);
    for (const y of [5, 7, 9, 11]) { dot(g, 6, y, P.greenD); dot(g, 10, y, P.greenD); }
    for (let x = 6; x <= 10; x++) dot(g, x, 13, P.greenD);
  },
  chard: (g) => {
    ell(g, 6, 7, 2.2, 2.6, P.leaf);
    ell(g, 10, 7, 2.2, 2.6, P.leafD);
    ell(g, 8, 9.6, 1.4, 1.6, P.leaf);
    for (let y = 9; y < 14; y++) dot(g, 8, y, P.white);
    for (const [x, y] of [[6, 5], [10, 5], [8, 6]]) dot(g, x, y, P.leafL);
  },
  leek: (g) => {
    // talo branco grosso e folhas longas em tiras
    for (let y = 9; y < 15; y++) { set(g, 7, y, P.white); set(g, 8, y, P.white); }
    for (let y = 9; y < 14; y++) set(g, 9, y, P.creamD);
    const strips = [[5, 2, 8, P.leafD], [6, 1, 9, P.leaf], [7, 2, 9, P.leafL], [9, 3, 9, P.leaf], [10, 4, 8, P.leafD]];
    for (const [x, y0, y1, color] of strips) {
      for (let y = y0; y <= y1; y++) set(g, x, y, color);
    }
    for (let y = 6; y < 9; y++) { set(g, 8, y, P.leafL); }
  },
  watermelon: (g) => {
    ell(g, 8, 8.6, 4.6, 4.2, P.green);
    for (const x of [5, 8, 11]) for (let y = 5; y < 13; y++) if (g[y] && g[y][x]) dot(g, x, y, P.greenD);
    ell(g, 6.6, 7, 1.2, 1.0, P.leafL);
  },
};

export function fruitArt(name) {
  const g = grid();
  (ART[name] || ART.poppy)(g);
  let rects = '';
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const color = g[y][x];
      if (!color) continue;
      rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}"/>`;
    }
  }
  return rects;
}

export function fruitNames() {
  return Object.keys(ART);
}
