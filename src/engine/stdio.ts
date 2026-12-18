export type FsCallback = (error: null, bytes: number) => void;

export type ReadRequest = {
  readonly buffer: Uint8Array;
  readonly offset: number;
  readonly length: number;
  readonly callback: FsCallback;
};

export type Stdin = {
  readonly writeLine: (line: string) => void;
  readonly read: (request: ReadRequest) => void;
};

export function createStdin(): Stdin {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const waiting: ReadRequest[] = [];

  function serveNext() {
    const chunk = chunks[0];
    const request = waiting[0];
    if (chunk === undefined || request === undefined) {
      return;
    }
    waiting.shift();
    const count = Math.min(request.length, chunk.length);
    request.buffer.set(chunk.subarray(0, count), request.offset);
    chunks.splice(0, 1, ...(count < chunk.length ? [chunk.subarray(count)] : []));
    request.callback(null, count);
  }

  return {
    writeLine(line) {
      chunks.push(encoder.encode(`${line}\n`));
      serveNext();
    },
    read(request) {
      waiting.push(request);
      serveNext();
    },
  };
}

export function createLineSplitter(onLine: (line: string) => void): (bytes: Uint8Array) => void {
  const decoder = new TextDecoder();
  let carry = "";
  return (bytes) => {
    const lines = (carry + decoder.decode(bytes, { stream: true })).split("\n");
    carry = lines.pop() ?? "";
    lines.forEach(onLine);
  };
}
