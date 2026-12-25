// The rules of Tinsel Trivia, with no drawing: the TV page and tools/tinsel-rules.mjs both use them.
// Phases: 'ask' (answers come in until time is up or everybody is in), 'show' (the right answer), then the next question
// or 'end'. Teamwork: right answers hang ornaments on one tree. Rivals: one point each. There is no way to lose.
export const QUESTIONS = 10, SPOTS = 20, SHOW_SECS = 9, SETTLE = 0.7;
/** An ornament spot is worth this much of a question: a tree fills when a bit over half of all answers are right. */
const PER_QUESTION = SPOTS / QUESTIONS / 0.55;

export function shuffle(list, rnd = Math.random) { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
/** Picks questions, those not seen lately first. seen holds question texts, oldest first; the new list comes back. */
export function deal(list, seen = [], n = QUESTIONS, rnd = Math.random) {
  const fresh = shuffle(list.filter(q => !seen.includes(q.q)), rnd), old = list.filter(q => seen.includes(q.q)).sort((a, b) => seen.indexOf(a.q) - seen.indexOf(b.q));
  const picked = [...fresh, ...old].slice(0, n), used = picked.map(q => q.q);
  return { picked: shuffle(picked, rnd), seen: [...seen.filter(q => !used.includes(q) && list.some(x => x.q === q)), ...used] };
}

/** What every game here shares: questions one after another, answers until the time is up or everybody is in, then a look at the result. */
class Rounds {
  get q() { return this.list[this.at]; }
  next() {
    if (this.at >= this.list.length - 1) { this.phase = 'end'; return; }
    this.at++; this.phase = 'ask'; this.left = this.secs; this.settle = 0; this.answers = new Map(); this.got = [];
  }
  /** One answer each, and it stays. */
  answer(id, i) {
    if (this.phase !== 'ask' || !(i >= 0 && i < this.choices) || this.answers.has(id)) return false;
    this.answers.set(id, i); return true;
  }
  everybody() { const w = this.who(); return w.length > 0 && w.every(id => this.answers.has(id)); }
  step(dt) {
    if (this.phase === 'ask') {
      this.left = Math.max(0, this.left - dt); this.settle = this.everybody() ? this.settle + dt : 0;
      if (this.left <= 0 || this.settle >= SETTLE) this.show();
    } else if (this.phase === 'show' && (this.left -= dt) <= 0) this.next();
  }
  show() { if (this.phase !== 'ask') return; this.phase = 'show'; this.left = SHOW_SECS; this.result(); }
}

export class Quiz extends Rounds {
  /** questions from deal(); secs: time to answer; who(): the ids of everybody who can answer right now; fan: the superfan's id,
   *  for the superfan against the family. */
  constructor({ questions, team = true, secs = 30, who, fan = '', rnd = Math.random }) {
    super(); Object.assign(this, { team: team && !fan, secs, who, fan, rnd, at: -1, choices: 3, hung: [], filled: 0, score: new Map(), right: 0, asked: 0, sides: { fan: 0, fam: 0 }, point: '' });
    this.list = questions.map(q => { const a = shuffle([q.a, ...q.no], rnd); return { q: q.q, more: q.more, a, right: a.indexOf(q.a), side: q.hard ? 'fan' : 'fam' }; });
    this.next();
  }
  get full() { return this.hung.length >= SPOTS; }
  result() {
    this.got = [...this.answers].filter(([, i]) => i === this.q.right).map(([id]) => id);
    this.asked += this.answers.size; this.right += this.got.length;
    for (const id of this.got) this.score.set(id, (this.score.get(id) || 0) + 1);
    if (this.fan) return this.duel();
    this.fresh = 0; if (!this.answers.size) return;
    // the share that was right counts, so a team of two and a team of twelve fill the tree equally fast
    this.filled += PER_QUESTION * this.got.length / this.answers.size;
    const order = shuffle(this.got, this.rnd); let k = 0;
    while (this.hung.length < Math.min(SPOTS, Math.floor(this.filled + 1e-6))) { this.hung.push(order[k++ % order.length]); this.fresh++; }
  }
  /** Each question belongs to one side; when that side misses, the other can steal it. The family's answer is its most picked one (a tie counts when the right one is in it). */
  duel() {
    const n = [0, 0, 0]; for (const [id, i] of this.answers) if (id !== this.fan) n[i]++;
    const ok = { fan: this.got.includes(this.fan), fam: n[this.q.right] > 0 && n[this.q.right] === Math.max(...n) }, mine = this.q.side, other = mine === 'fan' ? 'fam' : 'fan';
    this.point = ok[mine] ? mine : ok[other] ? other : ''; if (!this.point) return;
    this.sides[this.point]++; const from = this.point === 'fan' ? [this.fan] : shuffle(this.got.filter(id => id !== this.fan), this.rnd);
    for (let k = 0; k < 2 && this.hung.length < SPOTS; k++) this.hung.push(from[k % from.length]);
  }
  /** Rivals: everybody by score, with shared places. */
  places(ids) { const s = ids.map(id => ({ id, n: this.score.get(id) || 0 })).sort((a, b) => b.n - a.n); return s.map(p => ({ ...p, place: 1 + s.filter(o => o.n > p.n).length })); }
}
/** Half the questions for each side, taking turns, the family first. */
export function dealDuel(list, seen = [], n = QUESTIONS, rnd = Math.random) {
  const a = deal(list.filter(q => !q.hard), seen, n / 2, rnd), b = deal(list.filter(q => q.hard), seen, n / 2, rnd);
  return { picked: a.picked.flatMap((q, i) => [q, b.picked[i]]), seen: [...a.seen, ...b.seen] };
}

/** Nice List: everybody votes for a face. faces is the page's own list and may grow while a game is on. */
export class Votes extends Rounds {
  constructor({ list, faces, secs = 30, who, rnd = Math.random }) { super(); Object.assign(this, { list, faces, secs, who, rnd, at: -1, prizes: [] }); this.next(); }
  get choices() { return this.faces.length; }
  result() {
    const n = this.faces.map(() => 0); for (const i of this.answers.values()) n[i]++;
    this.most = Math.max(...n); const top = n.flatMap((v, i) => v === this.most ? [i] : []);
    this.won = shuffle(top, this.rnd).slice(0, this.most ? 3 : 1); // nobody voted: the TV picks someone
    this.prizes.push({ prize: this.q[1], won: this.won });
  }
}
