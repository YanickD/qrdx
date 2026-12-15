// The 3D scenes' scan score (scene-score-pill.tsx): the faced code as the
// stage draws it (stage.ts codePixels), scored by qrdx's
// getScanScoreFromPixels in a Web Worker (./scene-score-worker.ts), with the
// same checks, weights, camera model and grades as the playground's score.
// Where a worker can't run, it scores on the page.
import type { QRProps, ScanScoreResult } from "qrdx/core";
import { getSceneMatrix } from "./matrix";
import type {
  SceneScoreRequest,
  SceneScoreResponse,
} from "./scene-score-worker";
import type { CodePixels } from "./stage";

/**
 * The code and its quiet zone are drawn this many pixels across for the
 * score: the engine's PIXEL_SCORE_MIN_CODE_WIDTH, so each of its test sizes
 * is a downscale of the picture, as a phone's camera sees a printed code.
 */
export const SCORE_CODE_WIDTH = 640;

interface Job {
  props: QRProps;
  pixels: CodePixels;
  resolve: (result: ScanScoreResult) => void;
  reject: (error: unknown) => void;
}

/** Undefined until first used; null once it can't be used. */
let worker: Worker | null | undefined;
let nextId = 1;
const jobs = new Map<number, Job>();

const onPage = async (props: QRProps, pixels: CodePixels) => {
  const { getScanScoreFromPixels } = await import("qrdx/core");
  return await getScanScoreFromPixels(props, pixels);
};

function giveUp(failed: Worker) {
  if (worker === failed) worker = null;
  failed.terminate();
  for (const [id, job] of jobs) {
    jobs.delete(id);
    onPage(job.props, job.pixels).then(job.resolve, job.reject);
  }
}

function startWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof Worker === "undefined") {
    worker = null;
    return worker;
  }
  try {
    const started = new Worker(
      new URL("./scene-score-worker.ts", import.meta.url),
      { type: "module", name: "qrdx-scene-score" },
    );
    started.addEventListener(
      "message",
      (event: MessageEvent<SceneScoreResponse>) => {
        const response = event.data;
        const job = jobs.get(response.id);
        if (!job) return;
        jobs.delete(response.id);
        if ("result" in response) job.resolve(response.result);
        else {
          const error = new Error(response.error.message);
          error.name = response.error.name;
          job.reject(error);
        }
      },
    );
    started.addEventListener("error", (event) => {
      event.preventDefault();
      giveUp(started);
    });
    started.addEventListener("messageerror", () => giveUp(started));
    worker = started;
  } catch {
    worker = null;
  }
  return worker;
}

const luma = (rgb: readonly number[]) =>
  0.299 * (rgb[0] as number) +
  0.587 * (rgb[1] as number) +
  0.114 * (rgb[2] as number);

const hex = (rgb: readonly number[]) =>
  `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;

/** The middle colour of `tones` by lightness. */
const median = (tones: number[][]) => {
  const sorted = [...tones].sort((a, b) => luma(a) - luma(b));
  return sorted[Math.floor(sorted.length / 2)] ?? [0, 0, 0];
};

/**
 * The props the score reads for a scene's pixels: the link, level H, the
 * quiet zone drawn, and the code's colours as measured in the picture (the
 * middle tone of the dark modules' centres and of the light ones'), since a
 * scene has no single colour of its own for the contrast checks.
 */
export function sceneScoreProps(pixels: CodePixels, link: string): QRProps {
  const { dark, size } = getSceneMatrix(link);
  const across = size + 2 * pixels.quiet;
  const unit = pixels.width / across;
  const reach = Math.max(1, Math.floor(unit * 0.2));
  const darkTones: number[][] = [];
  const lightTones: number[][] = [];
  for (let row = 0; row < across; row++) {
    for (let column = 0; column < across; column++) {
      const x = column - pixels.quiet;
      const y = row - pixels.quiet;
      const isDark =
        x >= 0 && y >= 0 && x < size && y < size && Boolean(dark[y]?.[x]);
      const cx = Math.floor((column + 0.5) * unit);
      const cy = Math.floor((row + 0.5) * unit);
      const sum = [0, 0, 0];
      let count = 0;
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const px = Math.min(pixels.width - 1, Math.max(0, cx + dx));
          const py = Math.min(pixels.height - 1, Math.max(0, cy + dy));
          const i = (py * pixels.width + px) * 4;
          sum[0] += pixels.data[i] as number;
          sum[1] += pixels.data[i + 1] as number;
          sum[2] += pixels.data[i + 2] as number;
          count++;
        }
      }
      (isDark ? darkTones : lightTones).push(sum.map((c) => c / count));
    }
  }
  return {
    value: link,
    level: "H",
    margin: pixels.quiet,
    size: pixels.width,
    fgColor: hex(median(darkTones)),
    bgColor: hex(median(lightTones)),
  };
}

/** The scan score of a scene's faced code, decoded off the page where it can. */
export async function scoreScene(
  pixels: CodePixels,
  link: string,
  signal?: AbortSignal,
): Promise<ScanScoreResult> {
  const props = sceneScoreProps(pixels, link);
  const target = startWorker();
  if (!target) return await onPage(props, pixels);
  signal?.throwIfAborted();
  return await new Promise<ScanScoreResult>((resolve, reject) => {
    const id = nextId++;
    const onAbort = () => {
      if (!jobs.delete(id)) return;
      target.postMessage({ type: "cancel", id } satisfies SceneScoreRequest);
      reject(signal?.reason);
    };
    const settle =
      <T>(done: (value: T) => void) =>
      (value: T) => {
        signal?.removeEventListener("abort", onAbort);
        done(value);
      };
    jobs.set(id, {
      props,
      pixels,
      resolve: settle(resolve),
      reject: settle(reject),
    });
    signal?.addEventListener("abort", onAbort, { once: true });
    const data = new Uint8ClampedArray(pixels.data);
    target.postMessage(
      {
        type: "score",
        id,
        props,
        pixels: { data, width: pixels.width, height: pixels.height },
      } satisfies SceneScoreRequest,
      [data.buffer],
    );
  });
}
