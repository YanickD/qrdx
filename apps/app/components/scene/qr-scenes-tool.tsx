"use client";

import { CANONICAL_HOST, CANONICAL_ORIGIN } from "@repo/config";
import { toast } from "@repo/design-system";
import { cn } from "@repo/design-system/lib/utils";
import { Copy, Import, Share, TickCircle } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_SCENE,
  decodeSceneHash,
  encodeSceneHash,
  parseSceneLink,
  SCENE_IDS,
  SCENE_LINK_MAX,
  SCENE_PICTURE_SIZE,
  type SceneLinkError,
} from "@/lib/scene-link";
import { soundEvent } from "@/lib/sound/emit";
import { SceneFallback } from "./qr-scenes-fallback";
import { SceneView, type SceneViewHandle } from "./qr-scenes-view";
import type { SceneId } from "./scenes";

// The /qr-scenes page's tool: a link, a scene, the 3D view that turns into
// the link's code, and sharing and downloads. Nothing leaves the browser:
// the link lives in this page's state and its URL hash (lib/scene-link.ts).

/** The plain code's PNG size, px square. */
const CODE_SIZE = 1024;

/** Whether this browser can make a WebGL context (checked on a spare canvas). */
function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ??
      canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

const loadCode = () => import("./qr-scenes-code");

export function QrScenesTool() {
  const t = useTranslations("qrScenes.tool");
  const names = useTranslations("qrScenes.scenes");
  const ids = { input: useId(), message: useId() };
  const [input, setInput] = useState("");
  /** The visitor's own link; until they add one, the scene shows an example. */
  const [link, setLink] = useState<string | null>(null);
  const [scene, setScene] = useState<SceneId>(DEFAULT_SCENE);
  const [error, setError] = useState<SceneLinkError | null>(null);
  const [webgl, setWebgl] = useState<"checking" | "yes" | "no">("checking");
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<"picture" | "png" | "svg" | null>(null);
  const [hashRead, setHashRead] = useState(false);
  const reduced = useReducedMotion();
  const view = useRef<SceneViewHandle | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const drawnLink = link ?? CANONICAL_ORIGIN;
  const sceneName = names(`${scene}.name`);

  useEffect(() => {
    setWebgl(hasWebGL() ? "yes" : "no");
    setCanShare(typeof navigator.share === "function");
    return () => clearTimeout(copiedTimer.current);
  }, []);

  // A share link opens on its link and scene; so does a hash typed later.
  useEffect(() => {
    const read = () => {
      const shared = decodeSceneHash(window.location.hash);
      if (shared.link) {
        setLink(shared.link);
        setInput(shared.link);
        setError(null);
      }
      if (shared.scene) setScene(shared.scene);
    };
    read();
    setHashRead(true);
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  // The address keeps the link and the scene, so it can be shared as it is.
  useEffect(() => {
    if (!hashRead) return;
    const { hash, pathname, search } = window.location;
    if (!(link || hash || scene !== DEFAULT_SCENE)) return;
    const next = encodeSceneHash({ link: link ?? undefined, scene });
    if (hash !== next) {
      window.history.replaceState(null, "", `${pathname}${search}${next}`);
    }
  }, [hashRead, link, scene]);

  const onUnavailable = useCallback(() => setWebgl("no"), []);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseSceneLink(input);
    if (!parsed.ok) {
      setError(parsed.reason);
      return;
    }
    setError(null);
    setLink(parsed.link);
  };

  const shareUrl = () =>
    `${window.location.origin}${window.location.pathname}${encodeSceneHash({
      link: link ?? undefined,
      scene,
    })}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl());
      soundEvent("copy");
      setCopied(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: t("shareTitle"), url: shareUrl() });
    } catch (shareError) {
      if (
        shareError instanceof DOMException &&
        shareError.name === "AbortError"
      )
        return;
      toast.error(t("shareFailed"));
    }
  };

  const download = async (kind: "picture" | "png" | "svg") => {
    if (busy) return;
    setBusy(kind);
    try {
      const { downloadFile, getQRCodeDataUrl, plainCodeProps } =
        await loadCode();
      if (kind === "picture") {
        const picture = view.current?.snapshot(SCENE_PICTURE_SIZE);
        if (!picture) throw new Error("The scene isn't drawn yet");
        downloadFile(picture, `qrdx-scene-${scene}.png`);
      } else {
        const url = await getQRCodeDataUrl(plainCodeProps(drawnLink), kind, {
          width: CODE_SIZE,
          height: CODE_SIZE,
        });
        downloadFile(url, `qrdx-scene-code.${kind}`);
      }
      soundEvent("download");
    } catch (downloadError) {
      console.error("qr-scenes: download failed", downloadError);
      toast.error(t("downloadFailed"));
    } finally {
      setBusy(null);
    }
  };

  const errorMessage = (reason: SceneLinkError) => {
    switch (reason) {
      case "empty":
        return t("errors.empty");
      case "not-a-link":
        return t("errors.notALink");
      case "not-http":
        return t("errors.notHttp");
      case "too-long":
        return t("errors.tooLong", { max: SCENE_LINK_MAX });
    }
  };
  const message = error
    ? errorMessage(error)
    : link
      ? t("linkHint", { max: SCENE_LINK_MAX })
      : t("example", { host: CANONICAL_HOST });

  return (
    <div className="ph-no-capture grid w-full gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-12 lg:gap-y-8">
      <form
        className="flex flex-col gap-2.5 lg:col-start-2 lg:row-start-1"
        noValidate
        onSubmit={submit}
      >
        <label
          className="text-[14px] font-medium text-[var(--hc-ink)]"
          htmlFor={ids.input}
        >
          {t("linkLabel")}
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            aria-describedby={ids.message}
            aria-invalid={error ? true : undefined}
            autoCapitalize="none"
            autoComplete="url"
            autoCorrect="off"
            className="hc-field min-w-0 flex-1"
            dir="ltr"
            id={ids.input}
            inputMode="url"
            onChange={(event) => {
              setInput(event.target.value);
              if (error) setError(null);
            }}
            placeholder={t("linkPlaceholder")}
            spellCheck={false}
            type="url"
            value={input}
          />
          <button className="hc-b pri shrink-0" type="submit">
            {t("draw")}
          </button>
        </div>
        <p
          aria-live="polite"
          className={cn(
            "text-[13.5px] leading-[20px]",
            error ? "text-[var(--hc-bad)]" : "text-[var(--hc-mute)]",
          )}
          id={ids.message}
        >
          {message}
        </p>
      </form>

      <div className="lg:col-start-1 lg:row-span-3 lg:row-start-1">
        {webgl === "no" ? (
          <SceneFallback link={drawnLink} scene={scene} sceneName={sceneName} />
        ) : webgl === "yes" ? (
          <SceneView
            handleRef={view}
            link={drawnLink}
            onUnavailable={onUnavailable}
            reduced={reduced}
            scene={scene}
            sceneName={sceneName}
          />
        ) : (
          // Before the check: the frame the view will fill, so nothing moves.
          <div className="flex flex-col">
            <div className="aspect-square w-full border border-[var(--hc-line2)] bg-[var(--hc-bg)]" />
            <div className="h-[62px] border-x border-b border-[var(--hc-line2)] bg-[var(--hc-bg)]" />
          </div>
        )}
      </div>

      <fieldset className="min-w-0 lg:col-start-2 lg:row-start-2">
        <legend className="mb-2.5 text-[14px] font-medium text-[var(--hc-ink)]">
          {t("sceneLegend")}
        </legend>
        <div className="border border-[var(--hc-line2)] bg-[var(--hc-bg)]">
          {SCENE_IDS.map((id) => (
            <label
              className={cn(
                "relative flex cursor-pointer items-start gap-3 border-b border-[var(--hc-line)] px-4 py-3.5 transition-colors duration-150 last:border-b-0",
                "hover:bg-[var(--hc-bg2)] has-[:checked]:bg-[var(--hc-bg2)]",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[-2px] has-[:focus-visible]:outline-[var(--hc-blue)]",
              )}
              key={id}
            >
              <input
                checked={scene === id}
                className="sr-only"
                name="qr-scene"
                onChange={() => setScene(id)}
                type="radio"
                value={id}
              />
              <span
                aria-hidden
                className={cn(
                  "mt-[7px] inline-block size-2 shrink-0 border transition-colors duration-150",
                  scene === id
                    ? "border-[var(--hc-blue)] bg-[var(--hc-blue)]"
                    : "border-[var(--hc-node)] bg-transparent",
                )}
              />
              <span className="min-w-0">
                <span className="block text-[15px] leading-[22px] text-[var(--hc-ink)]">
                  {names(`${id}.name`)}
                </span>
                <span className="block text-[13.5px] leading-[20px] text-[var(--hc-mute)]">
                  {names(`${id}.line`)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-6 lg:col-start-2 lg:row-start-3">
        <fieldset className="flex min-w-0 flex-col gap-2.5">
          <legend className="mb-2.5 text-[14px] font-medium text-[var(--hc-ink)]">
            {t("shareLegend")}
          </legend>
          <div className="hc-btns">
            <button className="hc-b sec sm" onClick={copy} type="button">
              {copied ? (
                <TickCircle aria-hidden className="hc-ix" />
              ) : (
                <Copy aria-hidden className="hc-ix" />
              )}
              {copied ? t("copied") : t("copyLink")}
            </button>
            {canShare && (
              <button className="hc-b sec sm" onClick={share} type="button">
                <Share aria-hidden className="hc-ix" />
                {t("share")}
              </button>
            )}
          </div>
          <span aria-live="polite" className="sr-only">
            {copied ? t("copied") : ""}
          </span>
        </fieldset>
        <fieldset className="flex min-w-0 flex-col gap-2.5">
          <legend className="mb-2.5 text-[14px] font-medium text-[var(--hc-ink)]">
            {t("downloadLegend")}
          </legend>
          <div className="hc-btns">
            {webgl === "yes" && (
              <button
                aria-busy={busy === "picture" || undefined}
                className="hc-b pri sm"
                disabled={busy !== null}
                onClick={() => download("picture")}
                type="button"
              >
                <Import aria-hidden className="hc-ix" />
                {t("downloadPicture")}
              </button>
            )}
            <button
              aria-busy={busy === "png" || undefined}
              className="hc-b sec sm"
              disabled={busy !== null}
              onClick={() => download("png")}
              type="button"
            >
              <Import aria-hidden className="hc-ix" />
              {t("downloadCodePng")}
            </button>
            <button
              aria-busy={busy === "svg" || undefined}
              className="hc-b sec sm"
              disabled={busy !== null}
              onClick={() => download("svg")}
              type="button"
            >
              <Import aria-hidden className="hc-ix" />
              {t("downloadCodeSvg")}
            </button>
          </div>
          {webgl === "yes" && (
            <p className="text-[13px] text-[var(--hc-dim)]">
              {t("downloadPictureNote", { size: SCENE_PICTURE_SIZE })}
            </p>
          )}
        </fieldset>
      </div>
    </div>
  );
}
