"use client";

import { useConsentBannerInset } from "@repo/analytics/consent/banner-inset";
import { CANONICAL_HOST, CANONICAL_ORIGIN } from "@repo/config";
import { toast } from "@repo/design-system";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowDown2,
  Code1,
  Copy,
  Gallery,
  Import,
  RotateLeft,
  Share,
  TickCircle,
} from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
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
import {
  SceneView,
  type SceneViewHandle,
  type TurnPhase,
} from "./qr-scenes-view";
import type { SceneId } from "./scenes";
import type { FrameRect } from "./stage";

// The /qr-scenes page's stage: the 3D scene full-bleed under the site header,
// one floating bar (the link, the scene, Share, Download) and a hint line.
// Nothing leaves the browser: the link lives in this page's state and its URL
// hash (lib/scene-link.ts).

/** The plain code's PNG size, px square. */
const CODE_SIZE = 1024;
/** Below this width the bar becomes a bottom sheet and the scene sits on top. */
const PHONE = 640;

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

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

const loadCode = () => import("./qr-scenes-code");

/**
 * Where the scene goes on the stage: at an angle, all the room above the
 * bar (under the title on phones); facing you, a square clear of the bar
 * and the cookie banner (at the top on phones, the sheet under it).
 */
function framesFor(
  stage: HTMLElement,
  dock: HTMLElement,
  title: HTMLElement | null,
): { angled: FrameRect; faced: FrameRect } {
  const box = stage.getBoundingClientRect();
  const dockBox = dock.getBoundingClientRect();
  const phone = box.width < PHONE;
  const pad = phone ? 12 : 24;
  const top =
    phone && title ? title.getBoundingClientRect().bottom - box.top + 4 : pad;
  const bottom = dockBox.top - box.top - (phone ? 10 : 14);
  const angled = {
    x: phone ? 4 : pad,
    y: top,
    width: box.width - (phone ? 8 : pad * 2),
    height: Math.max(160, bottom - top),
  };
  const faced = {
    x: pad,
    y: top,
    width: box.width - pad * 2,
    height: Math.max(160, bottom - top),
  };
  if (phone) {
    faced.height = Math.min(faced.height, faced.width);
  }
  // The cookie banner (first visit) floats over the page's bottom: where it
  // would cover the faced code, the code sits higher and a little smaller.
  const banner = document
    .querySelector("#cookie-banner-title")
    ?.closest("section")
    ?.getBoundingClientRect();
  if (banner && banner.height > 0) {
    const side = Math.min(faced.width, faced.height);
    const left = box.left + faced.x + (faced.width - side) / 2;
    const squareBottom = faced.y + (faced.height + side) / 2;
    const bannerTop = banner.top - box.top;
    const across = banner.left < left + side && banner.right > left;
    if (across && bannerTop - 10 < squareBottom) {
      faced.height = Math.max(
        160,
        Math.min(faced.height, bannerTop - 10 - faced.y),
      );
    }
  }
  return { angled, faced };
}

const sameRect = (a: FrameRect | null, b: FrameRect) =>
  a !== null &&
  Math.abs(a.x - b.x) < 1 &&
  Math.abs(a.y - b.y) < 1 &&
  Math.abs(a.width - b.width) < 1 &&
  Math.abs(a.height - b.height) < 1;

export function QrScenesTool({ children }: { children?: ReactNode }) {
  const t = useTranslations("qrScenes.tool");
  const names = useTranslations("qrScenes.scenes");
  const ids = { input: useId(), message: useId(), hint: useId() };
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
  const [phase, setPhase] = useState<TurnPhase>("angle");
  const [frame, setFrame] = useState<FrameRect | null>(null);
  const [facedFrame, setFacedFrame] = useState<FrameRect | null>(null);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const touch = useMedia("(pointer: coarse)");
  const bannerInset = useConsentBannerInset();
  const view = useRef<SceneViewHandle | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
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

  // The scene's frame follows the stage, the bar and the cookie banner
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const dock = dockRef.current;
    if (!(stage && dock)) return;
    const update = () => {
      // The stage fills the window under whatever the site puts above it
      const top = stage.getBoundingClientRect().top + window.scrollY;
      stage.style.setProperty("--qs-top", `${Math.round(top)}px`);
      const next = framesFor(stage, dock, titleRef.current);
      setFrame((previous) =>
        sameRect(previous, next.angled) ? previous : next.angled,
      );
      setFacedFrame((previous) =>
        sameRect(previous, next.faced) ? previous : next.faced,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    observer.observe(dock);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [bannerInset, webgl]);

  // Space turns the scene from anywhere on the page's top, as the hint says
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target && target !== document.body) return;
      const stage = stageRef.current?.getBoundingClientRect();
      if (!stage || stage.bottom < 80 || stage.top > window.innerHeight * 0.6)
        return;
      event.preventDefault();
      view.current?.toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
  const live = webgl === "yes";
  const faced = phase === "facing";

  return (
    <div
      className="ph-no-capture qs-stage relative w-full overflow-hidden"
      data-turn-phase={phase}
      ref={stageRef}
    >
      {webgl === "no" ? (
        <div
          className="absolute"
          style={
            facedFrame
              ? {
                  left: facedFrame.x,
                  top: facedFrame.y,
                  width: facedFrame.width,
                  height: facedFrame.height,
                }
              : { inset: 0 }
          }
        >
          <SceneFallback link={drawnLink} scene={scene} sceneName={sceneName} />
        </div>
      ) : live ? (
        <SceneView
          faced={facedFrame}
          frame={frame}
          handleRef={view}
          hintId={ids.hint}
          link={drawnLink}
          onPhase={setPhase}
          onUnavailable={onUnavailable}
          reduced={reduced}
          scene={scene}
          sceneName={sceneName}
        />
      ) : null}

      <div className="qs-title" ref={titleRef}>
        {children}
      </div>

      <div className="qs-dock" ref={dockRef}>
        {live && (
          <p aria-live="polite" className="qs-hint" id={ids.hint}>
            {faced ? (
              <>
                <span className="qs-scan">
                  <i aria-hidden className="hc-sq" />
                  {t("scanNow")}
                </span>
                <button
                  className="qs-link"
                  onClick={() => view.current?.toggle()}
                  type="button"
                >
                  <RotateLeft aria-hidden className="hc-ix" />
                  {t("turnBack")}
                </button>
              </>
            ) : touch ? (
              t("hintTouch")
            ) : (
              t("hint")
            )}
          </p>
        )}

        <div className="qs-bar">
          <form className="qs-form" noValidate onSubmit={submit}>
            <label className="qs-field" htmlFor={ids.input}>
              <span className="qs-label">{t("linkLabel")}</span>
              <input
                aria-describedby={ids.message}
                aria-invalid={error ? true : undefined}
                autoCapitalize="none"
                autoComplete="url"
                autoCorrect="off"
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
            </label>
            <button className="hc-b pri sm qs-make" type="submit">
              {t("make")}
            </button>
          </form>

          {SCENE_IDS.length > 1 && (
            <fieldset className="qs-scenes">
              <legend className="sr-only">{t("sceneLegend")}</legend>
              {SCENE_IDS.map((id) => (
                <label className="qs-chip" key={id}>
                  <input
                    checked={scene === id}
                    className="sr-only"
                    name="qr-scene"
                    onChange={() => setScene(id)}
                    type="radio"
                    value={id}
                  />
                  {names(`${id}.name`)}
                </label>
              ))}
            </fieldset>
          )}

          <div className="qs-actions">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="hc-b sec sm" type="button">
                  {copied ? (
                    <TickCircle aria-hidden className="hc-ix" />
                  ) : (
                    <Share aria-hidden className="hc-ix" />
                  )}
                  {copied ? t("copied") : t("share")}
                  <ArrowDown2 aria-hidden className="hc-ix qs-caret" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-[60] w-56">
                <DropdownMenuItem onSelect={copy}>
                  <Copy aria-hidden />
                  {t("copyLink")}
                </DropdownMenuItem>
                {canShare && (
                  <DropdownMenuItem onSelect={share}>
                    <Share aria-hidden />
                    {t("shareDevice")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  aria-busy={busy !== null || undefined}
                  className="hc-b sec sm"
                  type="button"
                >
                  <Import aria-hidden className="hc-ix" />
                  {t("downloadLegend")}
                  <ArrowDown2 aria-hidden className="hc-ix qs-caret" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-[60] w-64">
                {live && (
                  <>
                    <DropdownMenuItem
                      disabled={busy !== null}
                      onSelect={() => download("picture")}
                    >
                      <Gallery aria-hidden />
                      {t("downloadPicture")}
                    </DropdownMenuItem>
                    <DropdownMenuLabel className="pt-0 text-[12px] font-normal text-[var(--hc-dim)]">
                      {t("downloadPictureNote", { size: SCENE_PICTURE_SIZE })}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem
                  disabled={busy !== null}
                  onSelect={() => download("png")}
                >
                  <Code1 aria-hidden />
                  {t("downloadCodePng")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={busy !== null}
                  onSelect={() => download("svg")}
                >
                  <Code1 aria-hidden />
                  {t("downloadCodeSvg")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <p
          aria-live="polite"
          className={cn("qs-message", error && "bad")}
          id={ids.message}
        >
          {message}
        </p>
        <span aria-live="polite" className="sr-only">
          {copied ? t("copied") : ""}
        </span>
      </div>
    </div>
  );
}
