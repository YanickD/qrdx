// Makes the print files in a worker of their own (./print-pack.worker.ts),
// one per job and ended after it, so its memory (a few hundred MB at
// 3072 px) goes back at once. Where a worker can't run (no Worker, or it
// fails to load), the same steps run on the page.
import type {
  PrintFiles,
  PrintRequest,
  PrintStep,
} from "./make-files";
import type {
  PrintWorkerRequest,
  PrintWorkerResponse,
} from "./print-pack.worker";

function errorOf({ name, message }: { name: string; message: string }) {
  const error = new Error(message);
  error.name = name;
  return error;
}

async function onThePage(
  request: PrintRequest,
  onStep?: (step: PrintStep) => void,
): Promise<PrintFiles | null> {
  const { makePrintFiles } = await import("./make-files");
  // A frame between steps, so the page can show the step.
  return makePrintFiles(request, async (step) => {
    onStep?.(step);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

let nextId = 1;

/**
 * The print PNG or the pack's files for `request` (see makePrintFiles).
 * Rejects when `signal` aborts.
 */
export function requestPrintFiles(
  request: PrintRequest,
  {
    onStep,
    signal,
  }: { onStep?: (step: PrintStep) => void; signal?: AbortSignal } = {},
): Promise<PrintFiles | null> {
  signal?.throwIfAborted();
  if (typeof Worker === "undefined") return onThePage(request, onStep);
  let worker: Worker;
  try {
    worker = new Worker(new URL("./print-pack.worker.ts", import.meta.url), {
      type: "module",
      name: "qrdx-art-print",
    });
  } catch {
    return onThePage(request, onStep);
  }
  const id = nextId++;
  return new Promise<PrintFiles | null>((resolve, reject) => {
    let started = false;
    const finish = () => {
      signal?.removeEventListener("abort", onAbort);
      worker.terminate();
    };
    const onAbort = () => {
      finish();
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    worker.addEventListener(
      "message",
      (event: MessageEvent<PrintWorkerResponse>) => {
        const response = event.data;
        if (response.id !== id) return;
        started = true;
        if ("step" in response) {
          onStep?.(response.step);
          return;
        }
        finish();
        if ("files" in response) resolve(response.files);
        else reject(errorOf(response.error));
      },
    );
    // A worker that didn't load: the page does the job instead.
    worker.addEventListener("error", (event) => {
      event.preventDefault();
      finish();
      if (started) reject(new Error(event.message || "The print worker failed"));
      else onThePage(request, onStep).then(resolve, reject);
    });
    worker.postMessage({ id, request } satisfies PrintWorkerRequest);
  });
}
