// A short video of a scene's turn, recorded in the browser (MediaRecorder on
// a canvas of its own), for the share sheet. Only where the browser can
// record a canvas; the sheet hides the option otherwise.
import type { SceneChoice } from "./catalog";

/** The formats tried, best first. */
const FORMATS = [
  { type: "video/mp4;codecs=avc1", extension: "mp4", label: "MP4" },
  { type: "video/mp4", extension: "mp4", label: "MP4" },
  { type: "video/webm;codecs=vp9", extension: "webm", label: "WebM" },
  { type: "video/webm", extension: "webm", label: "WebM" },
] as const;

export type VideoFormat = (typeof FORMATS)[number];

/** The format this browser records a canvas in, or null if it can't. */
export function videoFormat(): VideoFormat | null {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function"
  ) {
    return null;
  }
  return FORMATS.find((f) => MediaRecorder.isTypeSupported(f.type)) ?? null;
}

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/** The turn over the clip: a moment at an angle, the swing, then the code held. */
const turnAt = (seconds: number, total: number) => {
  const start = total * 0.2;
  const swing = 1.1;
  return ease(Math.min(1, Math.max(0, (seconds - start) / swing)));
};

/**
 * Records `seconds` of the scene turning to face you, `size` px square, on a
 * canvas of its own (the page's canvas is left alone).
 */
export async function recordTurn({
  choice,
  link,
  seconds = 4,
  size = 1080,
}: {
  choice: SceneChoice;
  link: string;
  seconds?: number;
  size?: number;
}): Promise<{ blob: Blob; format: VideoFormat }> {
  const format = videoFormat();
  if (!format) {
    throw new Error("This browser can't record a canvas");
  }
  const [{ createStage }, { SCENES }] = await Promise.all([
    import("./stage"),
    import("./scenes"),
  ]);
  const canvas = document.createElement("canvas");
  // Laid out (a stage measures its canvas) but out of sight
  Object.assign(canvas.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: `${size}px`,
    height: `${size}px`,
  });
  document.body.appendChild(canvas);
  const stage = createStage(canvas, {
    choice,
    link,
    motion: true,
    scene: SCENES[choice.scene],
  });
  stage.fixSize(size, size);
  stage.setTurn(0);
  stage.render(0);
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: format.type,
    videoBitsPerSecond: 8_000_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });
  recorder.start(250);
  const begin = performance.now();
  await new Promise<void>((resolve) => {
    const frame = (now: number) => {
      const elapsed = (now - begin) / 1000;
      stage.setTurn(turnAt(elapsed, seconds));
      stage.render(elapsed);
      if (elapsed < seconds) {
        requestAnimationFrame(frame);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
  recorder.stop();
  await stopped;
  for (const track of stream.getTracks()) track.stop();
  stage.dispose();
  canvas.remove();
  return { blob: new Blob(chunks, { type: format.type }), format };
}
