import { fruitArt } from './fruitArt.js';

/* Tamanho aproximado por semana (valores médios de referência; cada bebê cresce no seu ritmo). */

const LEN = {
  4: [0.05, 0.1], 5: [0.1, 0.2], 6: [0.3, 0.5], 7: [0.8, 1.2], 8: [1.4, 1.8],
  9: [2.1, 2.5], 10: [2.9, 3.3], 11: [3.9, 4.3], 12: [5.2, 5.6], 13: [7.2, 7.6],
  14: [8.5, 8.9], 15: [9.9, 10.3], 16: [11.4, 11.8], 17: [12.8, 13.2], 18: [14.0, 14.4],
  19: [15.1, 15.5], 20: [25.4, 25.8], 21: [26.5, 26.9], 22: [27.6, 28.0], 23: [28.7, 29.1],
  24: [29.8, 30.2], 25: [34.4, 34.8], 26: [35.4, 35.8], 27: [36.4, 36.8], 28: [37.4, 37.8],
  29: [38.4, 38.8], 30: [39.7, 40.1], 31: [40.9, 41.3], 32: [42.2, 42.6], 33: [43.5, 43.9],
  34: [44.8, 45.2], 35: [46.0, 46.4], 36: [47.2, 47.6], 37: [48.4, 48.8], 38: [49.6, 50.0],
  39: [50.5, 50.9], 40: [51.0, 51.5],
};

const WEIGHT = {
  4: [0, 1], 5: [0, 1], 6: [0, 1], 7: [0.5, 1.5], 8: [0.5, 1.5], 9: [1, 3], 10: [3, 5],
  11: [6, 8], 12: [12, 16], 13: [21, 25], 14: [41, 45], 15: [68, 72], 16: [98, 102],
  17: [138, 142], 18: [188, 192], 19: [238, 242], 20: [298, 302], 21: [358, 362],
  22: [428, 432], 23: [499, 503], 24: [598, 602], 25: [658, 662], 26: [758, 762],
  27: [873, 877], 28: [1003, 1007], 29: [1151, 1155], 30: [1317, 1321], 31: [1500, 1504],
  32: [1700, 1704], 33: [1916, 1920], 34: [2144, 2148], 35: [2381, 2385], 36: [2620, 2624],
  37: [2857, 2861], 38: [3081, 3085], 39: [3286, 3290], 40: [3460, 3464],
};

const FRUIT = {
  4: 'semente de papoula', 5: 'semente de gergelim', 6: 'grão de lentilha', 7: 'mirtilo',
  8: 'framboesa', 9: 'uva', 10: 'morango', 11: 'figo', 12: 'limão', 13: 'pêssego',
  14: 'limão siciliano', 15: 'maçã', 16: 'abacate', 17: 'pera', 18: 'pimentão',
  19: 'manga', 20: 'banana', 21: 'cenoura', 22: 'mamão', 23: 'grapefruit', 24: 'espiga de milho',
  25: 'nabo', 26: 'cebola', 27: 'couve-flor', 28: 'berinjela', 29: 'abóbora', 30: 'repolho',
  31: 'coco', 32: 'abóbora cabotiá', 33: 'abacaxi', 34: 'melão', 35: 'melão doce',
  36: 'alface romana', 37: 'acelga', 38: 'alho-poró', 39: 'melancia pequena', 40: 'melancia',
};

const SPRITE = {
  4: 'poppy', 5: 'sesame', 6: 'lentil', 7: 'blueberry', 8: 'raspberry', 9: 'grape',
  10: 'strawberry', 11: 'fig', 12: 'lemon', 13: 'peach', 14: 'lemon', 15: 'apple',
  16: 'avocado', 17: 'pear', 18: 'pepper', 19: 'mango', 20: 'banana', 21: 'carrot',
  22: 'papaya', 23: 'grapefruit', 24: 'corn', 25: 'turnip', 26: 'onion',
  27: 'cauliflower', 28: 'eggplant', 29: 'pumpkin', 30: 'cabbage', 31: 'coconut',
  32: 'squash', 33: 'pineapple', 34: 'melon', 35: 'honeydew', 36: 'romaine',
  37: 'chard', 38: 'leek', 39: 'watermelon', 40: 'watermelon',
};

const SEGMENTS = [
  { from: 4, to: 5, dev: 'Implantação no útero e início da formação do tubo neural.', tip: 'Anote a data da última menstruação e marque a primeira consulta.' },
  { from: 6, to: 8, dev: 'O coração começa a bater e braços e pernas aparecem como brotos.', tip: 'Leve suas dúvidas por escrito para o primeiro ultrassom.' },
  { from: 9, to: 12, dev: 'Os órgãos principais se formam; o bebê já se mexe, mesmo que você ainda não sinta.', tip: 'Assuma as tarefas mais pesadas da casa e ofereça pausas para ela deitar.' },
  { from: 13, to: 16, dev: 'Os ossos ganham força e o rosto fica mais definido.', tip: 'Comece a lista do enxoval e combine quem ajuda nas primeiras semanas.' },
  { from: 17, to: 20, dev: 'A audição se apura: o bebê começa a perceber a sua voz.', tip: 'Fale e leia perto da barriga; ele já escuta.' },
  { from: 21, to: 24, dev: 'Movimentos mais fortes e horários de sono próprios.', tip: 'Pergunte na consulta sobre a curva glicêmica e o melhor momento de fazer.' },
  { from: 25, to: 28, dev: 'Os pulmões amadurecem e os olhos começam a abrir.', tip: 'Reserve um fim de semana para montar o berço e o quarto.' },
  { from: 29, to: 32, dev: 'Ganha peso rápido e começa a se posicionar para o parto.', tip: 'Deixe a mala da maternidade pronta e o caminho até ela combinado.' },
  { from: 33, to: 36, dev: 'Ossos mais firmes e menos espaço para se mexer.', tip: 'Combine com a equipe os sinais de trabalho de parto e quando ir.' },
  { from: 37, to: 40, dev: 'Considerado a termo; continua ganhando peso até o nascimento.', tip: 'Mantenha o celular carregado e o carro com gasolina.' },
];

export function pixelArt(name, pixel = 6) {
  return `<svg class="pixel-art" viewBox="0 0 16 16" width="${pixel * 16}" height="${pixel * 16}" shape-rendering="crispEdges" role="img" aria-hidden="true">${fruitArt(name)}</svg>`;
}

const clampWeek = (w) => Math.min(40, Math.max(4, Math.round(w)));

export function weekInfo(weeks) {
  if (!Number.isFinite(weeks)) return null;
  const w = clampWeek(weeks);
  const len = LEN[w] || LEN[40];
  const weight = WEIGHT[w] || WEIGHT[40];
  const seg = SEGMENTS.find((s) => w >= s.from && w <= s.to) || SEGMENTS[SEGMENTS.length - 1];
  const px = 3 + Math.round((w - 4) * 0.55);
  return {
    week: w,
    lengthCm: len,
    weightG: weight,
    fruit: FRUIT[w] || FRUIT[40],
    sprite: SPRITE[w] || 'melon',
    dev: seg.dev,
    tip: seg.tip,
    pixel: px,
  };
}

export function formatLength([a, b]) {
  if (a < 1) return `${String(a).replace('.', ',')}–${String(b).replace('.', ',')} cm`;
  return `${Math.round(a)}–${Math.round(b)} cm`;
}

export function formatWeight([a, b]) {
  if (b < 1) return 'menos de 1 g';
  if (b < 1000) return `${Math.round(a)}–${Math.round(b)} g`;
  const g = (v) => (v / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${g(a)}–${g(b)} kg`;
}
