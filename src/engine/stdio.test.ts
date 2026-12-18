import { describe, expect, test } from "vitest";

import { createLineSplitter, createStdin, type ReadRequest } from "./stdio";

type Reader = {
  readonly request: ReadRequest;
  readonly results: number[];
  readonly text: () => string;
};

function reader(length: number): Reader {
  const buffer = new Uint8Array(length + 2);
  const results: number[] = [];
  const request: ReadRequest = { buffer, offset: 2, length, callback: (_error, bytes) => results.push(bytes) };
  const text = () => new TextDecoder().decode(buffer.subarray(2, 2 + (results.at(-1) ?? 0)));
  return { request, results, text };
}

describe("createStdin", () => {
  test("answers a read at once when a command is already queued", () => {
    const stdin = createStdin();
    stdin.writeLine("isready");
    const read = reader(64);
    stdin.read(read.request);
    expect(read.results).toEqual([8]);
    expect(read.text()).toBe("isready\n");
  });

  test("holds a read until the next command arrives, and never answers it with zero bytes", () => {
    const stdin = createStdin();
    const read = reader(64);
    stdin.read(read.request);
    expect(read.results).toEqual([]);
    stdin.writeLine("go nodes 1000");
    expect(read.text()).toBe("go nodes 1000\n");
  });

  test("hands out commands in the order they were written, split across short reads", () => {
    const stdin = createStdin();
    stdin.writeLine("position fen 8/8/8/8/8/8/8/K1k5 w - - 0 1 moves");
    stdin.writeLine("go movetime 3000");
    let received = "";
    for (let reads = 0; reads < 20; reads++) {
      const read = reader(7);
      stdin.read(read.request);
      received += read.text();
    }
    expect(received).toBe("position fen 8/8/8/8/8/8/8/K1k5 w - - 0 1 moves\ngo movetime 3000\n");
  });

  test("writes into the buffer at the offset Go asks for", () => {
    const stdin = createStdin();
    const read = reader(4);
    stdin.writeLine("uci");
    stdin.read(read.request);
    expect(Array.from(read.request.buffer.subarray(0, 2))).toEqual([0, 0]);
    expect(read.text()).toBe("uci\n");
  });
});

describe("createLineSplitter", () => {
  const encode = (text: string) => new TextEncoder().encode(text);

  test("passes on each complete line and keeps a partial one for the next write", () => {
    const lines: string[] = [];
    const split = createLineSplitter((line) => lines.push(line));
    split(encode("info depth 1 score cp 20 nodes 21 nps 21000 time 1 pv e2e4\nbest"));
    expect(lines).toEqual(["info depth 1 score cp 20 nodes 21 nps 21000 time 1 pv e2e4"]);
    split(encode("move e2e4\n"));
    expect(lines).toEqual(["info depth 1 score cp 20 nodes 21 nps 21000 time 1 pv e2e4", "bestmove e2e4"]);
  });

  test("splits one write holding several lines, as Stone's reply to uci is", () => {
    const lines: string[] = [];
    createLineSplitter((line) => lines.push(line))(encode("id name Stone 0.3.0\nid author the Stone Chess authors\nuciok\n"));
    expect(lines).toEqual(["id name Stone 0.3.0", "id author the Stone Chess authors", "uciok"]);
  });

  test("decodes a character split across two writes", () => {
    const lines: string[] = [];
    const split = createLineSplitter((line) => lines.push(line));
    const bytes = encode("info string ±\n");
    split(bytes.subarray(0, 13));
    split(bytes.subarray(13));
    expect(lines).toEqual(["info string ±"]);
  });
});
