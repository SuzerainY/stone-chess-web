import type { WorkerReply, WorkerRequest } from "./messages";
import { createLineSplitter, createStdin, type FsCallback } from "./stdio";

type FsCall = (
  fd: number,
  buffer: Uint8Array,
  offset: number,
  length: number,
  position: number | null,
  callback: FsCallback,
) => void;

type GoFs = { read: FsCall; write: FsCall };

type GoRuntime = {
  argv: string[];
  readonly importObject: WebAssembly.Imports;
  readonly run: (instance: WebAssembly.Instance) => Promise<void>;
};

type GoGlobals = {
  readonly Go: new () => GoRuntime;
  readonly fs: GoFs;
};

type StartRequest = Extract<WorkerRequest, { kind: "start" }>;

const stdoutFd = 1;
const stdin = createStdin();
const splitStdout = createLineSplitter((line) => reply({ kind: "line", line }));
const nextTask = createTaskQueue();

function reply(message: WorkerReply) {
  globalThis.postMessage(message);
}

function createTaskQueue(): (task: () => void) => void {
  const channel = new MessageChannel();
  const tasks: (() => void)[] = [];
  channel.port1.onmessage = () => tasks.shift()?.();
  return (task) => {
    tasks.push(task);
    channel.port2.postMessage(null);
  };
}

function writeStdout(buffer: Uint8Array, offset: number, length: number, callback: FsCallback) {
  splitStdout(buffer.subarray(offset, offset + length));
  nextTask(() => callback(null, length));
}

function installFs(fs: GoFs) {
  const stubWrite = fs.write.bind(fs);
  fs.read = (_fd, buffer, offset, length, _position, callback) => stdin.read({ buffer, offset, length, callback });
  fs.write = (fd, buffer, offset, length, position, callback) =>
    fd === stdoutFd
      ? writeStdout(buffer, offset, length, callback)
      : stubWrite(fd, buffer, offset, length, position, callback);
}

async function start(request: StartRequest): Promise<void> {
  await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ request.wasmExecUrl);
  const globals = globalThis as unknown as GoGlobals;
  installFs(globals.fs);
  const go = new globals.Go();
  go.argv = ["stone"];
  const instance = await WebAssembly.instantiate(request.module, go.importObject);
  await go.run(instance);
}

function stopped() {
  reply({ kind: "stopped" });
}

function handle(request: WorkerRequest) {
  switch (request.kind) {
    case "start":
      start(request).then(stopped, stopped);
      return;
    case "command":
      stdin.writeLine(request.line);
      return;
  }
}

globalThis.addEventListener("message", (event: MessageEvent<WorkerRequest>) => handle(event.data));
