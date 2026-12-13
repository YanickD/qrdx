// The print copy and the print pack's files, off the page (./client.ts
// starts it): resampling, the blend, the scan checks and the PNG take a few
// seconds at 3072 px, which would stop the page responding. Nothing here
// may import qrdx's React entry ("qrdx"): a worker can't load its
// components (in development their Fast Refresh wrappers throw), so the QR
// library comes from "qrdx/core" and the blend from art-blend-core.ts.
import {
  makePrintFiles,
  type PrintFiles,
  type PrintRequest,
  type PrintStep,
} from "./make-files";

export type PrintWorkerRequest = { id: number; request: PrintRequest };

export type PrintWorkerResponse =
  | { ready: true }
  | { id: number; step: PrintStep }
  | { id: number; files: PrintFiles | null }
  | { id: number; error: { name: string; message: string } };

const reply = (response: PrintWorkerResponse, transfer: Transferable[] = []) =>
  postMessage(response, { transfer });

addEventListener("message", (event: MessageEvent<PrintWorkerRequest>) => {
  const { id, request } = event.data;
  makePrintFiles(request, (step) => reply({ id, step }))
    .then((files) => {
      const transfer = files
        ? [files.png, files.pdf, files.jpg].flatMap((bytes) =>
            bytes ? [bytes.buffer as ArrayBuffer] : [],
          )
        : [];
      reply({ id, files }, transfer);
    })
    .catch((error: unknown) =>
      reply({
        id,
        error: {
          name: error instanceof Error ? error.name : "Error",
          message: error instanceof Error ? error.message : String(error),
        },
      }),
    );
});

// Loaded: the page waits for this before trusting the worker with a job.
reply({ ready: true });
