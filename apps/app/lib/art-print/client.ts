// Makes the print files in a worker of their own (./print-pack.worker.ts),
// one per job and ended after it, so its memory (a few hundred MB at
// 3072 px) goes back at once. Where a worker can't run (no Worker, it fails
// to load, or it doesn't say it's ready in READY_TIMEOUT_MS: a module that
// throws while a worker loads it may never fire an error), the same steps
// run on the page.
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

/** How long a new worker may take to load before the page does the job. */
export const READY_TIMEOUT_MS = 10_000;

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
    let ready = false;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      worker.terminate();
    };
    // A worker that never loads: the page does the job instead.
    const onThePageInstead = () => {
      if (settled) return;
      finish();
      onThePage(request, onStep).then(resolve, reject);
    };
    timer = setTimeout(() => {
      if (!ready) onThePageInstead();
    }, READY_TIMEOUT_MS);
    const onAbort = () => {
      finish();
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    worker.addEventListener(
      "message",
      (event: MessageEvent<PrintWorkerResponse>) => {
        const response = event.data;
        if ("ready" in response) {
          ready = true;
          return;
        }
        if (response.id !== id) return;
        if ("step" in response) {
          onStep?.(response.step);
          return;
        }
        finish();
        if ("files" in response) resolve(response.files);
        else reject(errorOf(response.error));
      },
    );
    worker.addEventListener("error", (event) => {
      event.preventDefault();
      if (!ready) {
        onThePageInstead();
        return;
      }
      finish();
      reject(new Error(event.message || "The print worker failed"));
    });
    worker.postMessage({ id, request } satisfies PrintWorkerRequest);
  });
}
