export const BROADCAST_TEMPLATE_COUNT = 12;
const LAST_EVENT_KEY = "courtframe.last-broadcast.event";
const LAST_TEMPLATE_KEY = "courtframe.last-broadcast.template";
const TEMPLATE_HISTORY_KEY = "courtframe.broadcast-template-history";
const HISTORY_LIMIT = 10;

function hash(value) {
 let result = 0;
 for (let i = 0; i < value.length; i++) result = (result * 31 + value.charCodeAt(i)) >>> 0;
 return result;
}

function validTemplate(value) {
 return Number.isInteger(value) && value >= 0 && value < BROADCAST_TEMPLATE_COUNT;
}

function historyFromStorage(savedTemplate) {
 const raw = localStorage.getItem(TEMPLATE_HISTORY_KEY);
 if (raw === null) return validTemplate(savedTemplate) ? [savedTemplate] : [];

 const history = JSON.parse(raw);
 if (!Array.isArray(history) || history.length > HISTORY_LIMIT || history.some(value => !validTemplate(value))) {
  throw new Error("Saved broadcast template history is invalid.");
 }
 return history;
}

export function selectBroadcastTemplate(eventKey, preview = false) {
 if (!eventKey) return 0;

 const previousEvent = localStorage.getItem(LAST_EVENT_KEY);
 const savedTemplate = localStorage.getItem(LAST_TEMPLATE_KEY);
 const previousTemplate = savedTemplate === null ? NaN : Number(savedTemplate);
 const history = historyFromStorage(previousTemplate);
 const hasPreviousTemplate = validTemplate(previousTemplate);

 if (previousEvent === eventKey && hasPreviousTemplate) {
  if (!preview && !history.includes(previousTemplate)) localStorage.setItem(TEMPLATE_HISTORY_KEY, JSON.stringify([...history, previousTemplate].slice(-HISTORY_LIMIT)));
  return previousTemplate;
 }

 const available = Array.from({length:BROADCAST_TEMPLATE_COUNT},(_,index)=>index).filter(index=>!history.includes(index));
 if (!available.length) throw new Error("No broadcast template remains outside the recent history.");
 const template = available[hash(eventKey) % available.length];
 if (!preview) {
  localStorage.setItem(LAST_EVENT_KEY, eventKey);
  localStorage.setItem(LAST_TEMPLATE_KEY, String(template));
  localStorage.setItem(TEMPLATE_HISTORY_KEY, JSON.stringify([...history, template].slice(-HISTORY_LIMIT)));
 }
 return template;
}

function factorial(value) {
 let result = 1n;
 for (let i = 2; i <= value; i++) result *= BigInt(i);
 return result;
}

function permutation(length, rank) {
 const remaining = Array.from({length},(_,index)=>index);
 const result = [];
 for (let size = length; size > 0; size--) {
  const block = factorial(size - 1);
  const index = Number(rank / block);
  rank %= block;
  result.push(remaining.splice(index, 1)[0]);
 }
 return result;
}

export function arrangeTemplate(cards, template, offset, columnSizes) {
 const sizes = columnSizes[template % columnSizes.length];
 if (sizes.reduce((total,size)=>total+size,0) !== cards.length) throw new Error("Template columns do not match the broadcast panels.");

 const rank = BigInt((template + offset) % BROADCAST_TEMPLATE_COUNT) * factorial(cards.length) / BigInt(BROADCAST_TEMPLATE_COUNT);
 const order = permutation(cards.length, rank);
 let position = 0;
 return sizes.map(size => {
  const group = order.slice(position, position + size).map(index => cards[index]);
  position += size;
  return group;
 });
}

export function shuffledSceneDeck(cards, template, cycle, phase) {
 if (!Array.isArray(cards) || !cards.length) return [];
 const seed = (((template + 1) * 73856093) ^ ((cycle + 1) * 19349663) ^ [...String(phase)].reduce((value,char)=>((value * 31) + char.charCodeAt(0)) >>> 0, 0)) >>> 0;
 let random = seed;
 const deck = Array.from(cards);
 for (let index = deck.length - 1; index > 0; index--) {
  random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
  const swap = random % (index + 1);
  [deck[index], deck[swap]] = [deck[swap], deck[index]];
 }
 return deck;
}

function sceneHash(value) {
 let result = 2166136261;
 for (const char of String(value)) result = Math.imul(result ^ char.charCodeAt(0), 16777619) >>> 0;
 return result;
}

export function sceneVariant(template, cycle, phase, key, count = 3) {
 if (!Number.isInteger(count) || count < 1) throw new Error("Scene variant count must be a positive integer.");
 return (sceneHash([template, phase, key].join(":")) + cycle) % count;
}

export function leaderGroupSizes(count, template, phase) {
 const patterns = {
  1: [[1]],
  2: [[2], [1, 1]],
  3: [[3], [1, 1, 1], [2, 1], [1, 2]],
  4: [[4], [2, 2], [3, 1], [1, 3], [2, 1, 1], [1, 2, 1], [1, 1, 2], [1, 1, 1, 1]]
 }[count];
 if (!patterns) throw new Error("Leader grouping supports one to four categories.");
 return patterns[sceneHash([template, phase, "leaders"].join(":")) % patterns.length];
}
