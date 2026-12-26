import { createInterface } from "node:readline";

const script = {
  name: "Fake 1.0",
  options: ["option name Hash type spin default 16 min 1 max 1024", "option name Ponder type check default false"],
  mateWhen: "no-such-position",
  scores: [],
  exitOn: "no-such-command",
  silentOn: "no-such-command",
  chatter: false,
  uciDelayMs: 0,
  ...JSON.parse(process.argv[2] ?? "{}"),
};

let position = "";

function write(line) {
  process.stdout.write(`${line}\n`);
}

function depthFor(nodes) {
  return Math.max(1, String(nodes).length - 1);
}

function scoreFor(line) {
  if (line.includes(script.mateWhen)) {
    return "mate 2";
  }
  return script.scores.find(([fragment]) => line.includes(fragment))?.[1] ?? "cp 17";
}

function search(go) {
  const nodes = Number(/nodes (\d+)/.exec(go)?.[1] ?? "1000");
  const score = scoreFor(`${position} ${go}`);
  for (let depth = 1; depth <= depthFor(nodes); depth += 1) {
    write(`info depth ${depth} score ${score} nodes ${depth * 10} nps 1000 time 1 pv e2e4`);
  }
  write("bestmove e2e4");
}

function handshake() {
  if (script.name !== null) {
    write(`id name ${script.name}`);
  }
  script.options.forEach(write);
  write(script.chatter ? "uciok\ninfo string unasked" : "uciok");
}

const answers = {
  uci: () => setTimeout(handshake, script.uciDelayMs),
  isready: () => write("readyok"),
  position: (line) => {
    position = line;
  },
  go: search,
  quit: () => process.exit(0),
};

createInterface({ input: process.stdin }).on("line", (line) => {
  if (line.startsWith(script.exitOn)) {
    process.stderr.write(`fake: crashed on ${line}\n`);
    process.exit(3);
  }
  if (line.startsWith(script.silentOn)) {
    return;
  }
  answers[line.split(" ")[0]]?.(line);
});
