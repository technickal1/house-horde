// Is there always a way through? A bot that never slips plays 30 long runs on each level; it should hardly ever crash.
// node tools/fence-fair.mjs [runs] [easy|normal|wild]
import { Run, Bot } from '../fence-hoppers/run.js';
const runs = +process.argv[2] || 30; let bad = false;
for (const skill of process.argv[3] ? [process.argv[3]] : ['easy', 'normal', 'wild']) {
  let crashes = 0, mins = 0;
  for (let i = 0; i < runs; i++) {
    const run = new Run({ seed: i + 100, skill }), bot = new Bot(0, { slip: 0, wob: 0.02, seed: i });
    while (!run.over && run.time < 300) {
      bot.think(run); run.step(1 / 60);
      for (const e of run.events) if (e.k === 'crash') { crashes++; console.log(`  ${skill} seed ${i + 100} at ${run.time.toFixed(1)}s: ${e.o.t} in lane ${e.o.lane}`); }
      run.events.length = 0;
    }
    mins += run.time / 60;
  }
  console.log(`${skill}: ${crashes} crashes in ${mins.toFixed(0)} minutes`); if (crashes > mins / 20) bad = true;
}
console.log(bad ? 'FAIL: too many crashes for a bot that never slips' : 'ok: there is always a way through'); process.exit(bad ? 1 : 0);
