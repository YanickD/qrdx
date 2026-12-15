"use client";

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
  Brush2,
  Code1,
  Copy,
  Gallery,
  Import,
  Link21,
  Lovely,
  Moon,
  RotateLeft,
  ScanBarcode,
  Share,
  Shuffle,
  Sun1,
  Sun as SunIcon,
  TickCircle,
} from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  decodeSceneHash,
  decodeSceneQuery,
  encodeSceneHash,
  encodeSceneQuery,
  parseSceneLink,
  SCENE_LINK_MAX,
  SCENE_PICTURE_SIZE,
  type SceneLinkError,
} from "@/lib/scene-link";
import { soundEvent } from "@/lib/sound/emit";
import {
  COMBINATION_COUNT,
  defaultChoice,
  HERO_CHOICES,
  HERO_IDS,
  type HeroId,
  LIGHT_IDS,
  type SceneChoice,
  SKY_IDS,
  shuffleChoice,
} from "./catalog";
import { SceneFallback } from "./qr-scenes-fallback";
import {
  SceneView,
  type SceneViewHandle,
  type TurnPhase,
} from "./qr-scenes-view";
import type { FrameRect } from "./stage";
import { SWATCHES } from "./swatches";

// The /qr-scenes editor: a top bar (Share, Download), a panel of tabs on the
// start side (Link, Scene, Style) built like the playground's, and the 3D
// stage. Nothing leaves the browser: the link lives in this page's state and
// its URL hash, the combination in its query (lib/scene-link.ts).

const CODE_SIZE = 1024;
const LIGHT_ICONS = { day: Sun1, golden: SunIcon, night: Moon } as const;
type Tab = "link" | "scene" | "style";

/** A small still of each scene (public/images/qr-scenes), for the Scene cards. */
export const sceneCardSrc = (scene: HeroId) =>
  `/images/qr-scenes/${scene}-card.webp`;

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

/** The stage's frames: the whole stage at an angle and facing you, above the hint row, clear of the cookie banner. */
function framesFor(
  stage: HTMLElement,
  hint: HTMLElement | null,
): { angled: FrameRect; faced: FrameRect } {
  const box = stage.getBoundingClientRect();
  const hintTop = hint
    ? hint.getBoundingClientRect().top - box.top
    : box.height;
  // Air round the tile: more at an angle, less when the code faces you
  const short = Math.min(box.width, hintTop);
  const pad = box.width < 640 ? 12 : Math.round(short * 0.1) + 24;
  const facePad = box.width < 640 ? 10 : Math.round(short * 0.04) + 16;
  const angled = {
    x: pad,
    y: pad,
    width: box.width - pad * 2,
    height: Math.max(160, hintTop - pad * 1.4),
  };
  const faced = {
    x: facePad,
    y: facePad,
    width: box.width - facePad * 2,
    height: Math.max(160, hintTop - facePad - 8),
  };
  const banner = document
    .querySelector("#cookie-banner-title")
    ?.closest("section")
    ?.getBoundingClientRect();
  if (banner && banner.height > 0) {
    const side = Math.min(faced.width, faced.height);
    const left = box.left + faced.x + (faced.width - side) / 2;
    const bottom = faced.y + (faced.height + side) / 2;
    const bannerTop = banner.top - box.top;
    if (
      banner.left < left + side &&
      banner.right > left &&
      bannerTop - 10 < bottom
    ) {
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
  ["x", "y", "width", "height"].every(
    (k) => Math.abs(a[k as keyof FrameRect] - b[k as keyof FrameRect]) < 1,
  );

export function QrScenesTool({ title }: { title?: ReactNode }) {
  const t = useTranslations("qrScenes.tool");
  const e = useTranslations("qrScenes.editor");
  // Colour and frame names, keyed by ids from the catalog (a scene test
  // checks that each one has its English message)
  const optionName = e as unknown as (key: string) => string;
  const names = useTranslations("qrScenes.scenes");
  const ids = {
    input: useId(),
    message: useId(),
    hint: useId(),
    panel: useId(),
  };
  const [tab, setTab] = useState<Tab>("link");
  const [input, setInput] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [choice, setChoice] = useState<SceneChoice>(defaultChoice());
  const [error, setError] = useState<SceneLinkError | null>(null);
  const [webgl, setWebgl] = useState<"checking" | "yes" | "no">("checking");
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<"picture" | "png" | "svg" | null>(null);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<TurnPhase>("angle");
  const [frame, setFrame] = useState<FrameRect | null>(null);
  const [facedFrame, setFacedFrame] = useState<FrameRect | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const touch = useMedia("(pointer: coarse)");
  const view = useRef<SceneViewHandle | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const drawnLink = link ?? CANONICAL_ORIGIN;
  const sceneName = names(`${choice.scene}.name`);
  const faced = phase === "facing";

  useEffect(() => {
    setWebgl(hasWebGL() ? "yes" : "no");
    setCanShare(typeof navigator.share === "function");
    return () => clearTimeout(copiedTimer.current);
  }, []);

  // A share link opens on its combination (query) and link (hash)
  useEffect(() => {
    const read = () => {
      const fromQuery = decodeSceneQuery(window.location.search);
      const shared = decodeSceneHash(window.location.hash);
      const hasQuery = new URLSearchParams(window.location.search).has("scene");
      setChoice(
        hasQuery
          ? fromQuery
          : shared.scene
            ? defaultChoice(shared.scene)
            : fromQuery,
      );
      if (shared.link) {
        setLink(shared.link);
        setInput(shared.link);
        setError(null);
      }
    };
    read();
    setReady(true);
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  // The address keeps the combination and the link, so it can be shared as it is
  useEffect(() => {
    if (!ready) return;
    const { pathname } = window.location;
    const next = `${pathname}${encodeSceneQuery(choice)}${encodeSceneHash({ link: link ?? undefined })}`;
    if (
      `${pathname}${window.location.search}${window.location.hash}` !== next
    ) {
      window.history.replaceState(null, "", next);
    }
  }, [ready, choice, link]);

  // The link applies on its own once it's a valid one (a short pause after typing)
  useEffect(() => {
    if (!input.trim()) {
      setError(null);
      return;
    }
    const timer = setTimeout(() => {
      const parsed = parseSceneLink(input);
      if (parsed.ok) {
        setError(null);
        setLink(parsed.link);
      } else {
        setError(parsed.reason);
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [input]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measures when the stage swaps between the 3D canvas and the plain code
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => {
      const next = framesFor(stage, hintRef.current);
      setFrame((p) => (sameRect(p, next.angled) ? p : next.angled));
      setFacedFrame((p) => (sameRect(p, next.faced) ? p : next.faced));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    window.addEventListener("resize", update);
    const later = setTimeout(update, 1500);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      clearTimeout(later);
    };
  }, [webgl]);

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

  // The editor fills the window under whatever the site puts above it
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const top = root.getBoundingClientRect().top + window.scrollY;
    root.style.setProperty("--qe-top", `${Math.round(top)}px`);
  }, []);

  const onUnavailable = useCallback(() => setWebgl("no"), []);
  const pick = (next: Partial<SceneChoice>) =>
    setChoice((current) => ({ ...current, ...next }));
  const pickScene = (scene: HeroId) =>
    setChoice((current) =>
      current.scene === scene
        ? current
        : { ...defaultChoice(scene), light: current.light, sky: current.sky },
    );

  const shareUrl = () =>
    `${window.location.origin}${window.location.pathname}${encodeSceneQuery(choice)}${encodeSceneHash({ link: link ?? undefined })}`;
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
        downloadFile(picture, `qrdx-scene-${choice.scene}.png`);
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

  const errorMessage = (reason: SceneLinkError) =>
    reason === "empty"
      ? t("errors.empty")
      : reason === "not-a-link"
        ? t("errors.notALink")
        : reason === "not-http"
          ? t("errors.notHttp")
          : t("errors.tooLong", { max: SCENE_LINK_MAX });
  const live = webgl === "yes";
  const host = (() => {
    try {
      return new URL(drawnLink).host;
    } catch {
      return CANONICAL_HOST;
    }
  })();
  const { colours, frames } = HERO_CHOICES[choice.scene];
  const tabs: { id: Tab; icon: typeof Link21; label: string }[] = [
    { id: "link", icon: Link21, label: e("tabs.link") },
    { id: "scene", icon: Gallery, label: e("tabs.scene") },
    { id: "style", icon: Brush2, label: e("tabs.style") },
  ];

  return (
    <div
      className="ph-no-capture qe-editor"
      data-turn-phase={phase}
      ref={rootRef}
    >
      <div className="qe-top">
        <div className="qe-title">{title}</div>
        <div className="qe-actions">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label={copied ? t("copied") : t("share")}
                className="hc-b sec sm"
                type="button"
              >
                {copied ? (
                  <TickCircle aria-hidden className="hc-ix" />
                ) : (
                  <Share aria-hidden className="hc-ix" />
                )}
                <span className="qe-label">
                  {copied ? t("copied") : t("share")}
                </span>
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
                aria-label={t("downloadLegend")}
                className="hc-b pri sm"
                type="button"
              >
                <Import aria-hidden className="hc-ix" />
                <span className="qe-label">{t("downloadLegend")}</span>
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

      <div className="qe-body">
        <aside className="qe-panel">
          <div aria-label={e("tabsLabel")} className="qe-tabs" role="tablist">
            {tabs.map(({ id, icon: Icon, label }) => (
              <button
                aria-controls={ids.panel}
                aria-selected={tab === id}
                className="qe-tab"
                data-tab={id}
                key={id}
                onClick={() => setTab(id)}
                role="tab"
                type="button"
              >
                <Icon aria-hidden className="hc-ix" />
                {label}
              </button>
            ))}
          </div>
          <div className="qe-pane" id={ids.panel} role="tabpanel">
            {tab === "link" && (
              <section className="qe-section">
                <p className="qe-step">{e("steps.link")}</p>
                <label className="qe-heading" htmlFor={ids.input}>
                  {t("linkLabel")}
                </label>
                <input
                  aria-describedby={ids.message}
                  aria-invalid={error ? true : undefined}
                  autoCapitalize="none"
                  autoComplete="url"
                  autoCorrect="off"
                  className="hc-field qe-field"
                  dir="ltr"
                  id={ids.input}
                  inputMode="url"
                  onChange={(event) => setInput(event.target.value)}
                  placeholder={t("linkPlaceholder")}
                  spellCheck={false}
                  type="url"
                  value={input}
                />
                <p
                  aria-live="polite"
                  className={cn("qe-note", error && "bad")}
                  id={ids.message}
                >
                  {error
                    ? errorMessage(error)
                    : link
                      ? e("scansOpen", { host })
                      : t("example", { host: CANONICAL_HOST })}
                </p>
                <p className="qe-note">
                  {t("linkHint", { max: SCENE_LINK_MAX })}
                </p>
                <button
                  className="qe-next"
                  onClick={() => setTab("scene")}
                  type="button"
                >
                  <span>2</span>
                  {e("next.scene")}
                </button>
              </section>
            )}
            {tab === "scene" && (
              <section className="qe-section">
                <p className="qe-step">{e("steps.scene")}</p>
                <div className="qe-cards">
                  {HERO_IDS.map((id) => (
                    <button
                      aria-pressed={choice.scene === id}
                      className="qe-card"
                      key={id}
                      onClick={() => pickScene(id)}
                      type="button"
                    >
                      <img
                        alt=""
                        decoding="async"
                        height={240}
                        loading="lazy"
                        src={sceneCardSrc(id)}
                        width={240}
                      />
                      <span className="qe-card-name">
                        {names(`${id}.name`)}
                      </span>
                      <span className="qe-card-line">
                        {names(`${id}.line`)}
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  className="qe-next"
                  onClick={() => setTab("style")}
                  type="button"
                >
                  <span>3</span>
                  {e("next.style")}
                </button>
              </section>
            )}
            {tab === "style" && (
              <section className="qe-section">
                <div className="qe-row">
                  <p className="qe-step">{e("steps.style")}</p>
                  <button
                    className="hc-b sec sm"
                    onClick={() => setChoice(shuffleChoice())}
                    type="button"
                  >
                    <Shuffle aria-hidden className="hc-ix" />
                    {e("shuffle")}
                  </button>
                </div>
                <p className="qe-note">
                  {e("combinations", { count: COMBINATION_COUNT })}
                </p>
                <fieldset className="qe-group">
                  <legend className="qe-heading">{e("colour")}</legend>
                  <div className="qe-swatches">
                    {colours.map((id) => (
                      <button
                        aria-pressed={choice.colour === id}
                        className="qe-swatch"
                        key={id}
                        onClick={() => pick({ colour: id })}
                        title={optionName(`colours.${choice.scene}.${id}`)}
                        type="button"
                      >
                        <span aria-hidden className="qe-dots">
                          {SWATCHES[choice.scene][id].map((c) => (
                            <i key={c} style={{ background: c }} />
                          ))}
                        </span>
                        <span className="qe-swatch-name">
                          {optionName(`colours.${choice.scene}.${id}`)}
                        </span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="qe-group">
                  <legend className="qe-heading">{e("light")}</legend>
                  <div className="qe-segments">
                    {LIGHT_IDS.map((id) => {
                      const Icon = LIGHT_ICONS[id];
                      return (
                        <button
                          aria-pressed={choice.light === id}
                          className="qe-segment"
                          key={id}
                          onClick={() => pick({ light: id })}
                          type="button"
                        >
                          <Icon aria-hidden className="hc-ix" />
                          {e(`lights.${id}`)}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <fieldset className="qe-group">
                  <legend className="qe-heading">{e("frame")}</legend>
                  <div className="qe-segments">
                    {frames.map((id) => (
                      <button
                        aria-pressed={choice.frame === id}
                        className="qe-segment"
                        key={id}
                        onClick={() => pick({ frame: id })}
                        type="button"
                      >
                        {optionName(`frames.${choice.scene}.${id}`)}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="qe-group">
                  <legend className="qe-heading">{e("sky")}</legend>
                  <div className="qe-chips">
                    {SKY_IDS.map((id) => (
                      <button
                        aria-pressed={choice.sky === id}
                        className="qe-chip"
                        key={id}
                        onClick={() => pick({ sky: id })}
                        type="button"
                      >
                        {id === "petals" && (
                          <Lovely aria-hidden className="hc-ix" />
                        )}
                        {e(`skies.${id}`)}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </section>
            )}
          </div>
        </aside>

        {/* The season's character stands in this canvas's corner, as on the
            playground's (components/seasonal/playground-layer.tsx) */}
        <div
          className={cn("qe-stage", `light-${choice.light}`)}
          data-season-canvas=""
          ref={stageRef}
        >
          {webgl === "no" ? (
            <div className="absolute inset-0 p-6">
              <SceneFallback
                accent={SWATCHES[choice.scene][choice.colour]?.[2] ?? "#155dfc"}
                link={drawnLink}
                scene={choice.scene}
                sceneName={sceneName}
              />
            </div>
          ) : live ? (
            <SceneView
              choice={choice}
              faced={facedFrame}
              frame={frame}
              handleRef={view}
              hintId={ids.hint}
              link={drawnLink}
              onPhase={setPhase}
              onUnavailable={onUnavailable}
              reduced={reduced}
              sceneName={sceneName}
            />
          ) : null}
          {/* What the scene draws, kept clear of the season's character
              (the code's quiet zone above all, once it faces you) */}
          {live && (faced ? facedFrame : frame) && (
            <div
              aria-hidden
              className="pointer-events-none absolute"
              data-season-keep-clear=""
              style={(() => {
                const rect = (faced ? facedFrame : frame) as FrameRect;
                return {
                  left: rect.x,
                  top: rect.y,
                  width: rect.width,
                  height: rect.height,
                };
              })()}
            />
          )}
          {live && (
            <div className="qe-hint" ref={hintRef}>
              <p aria-live="polite" id={ids.hint}>
                {faced ? (
                  <span className="qs-scan">
                    <ScanBarcode aria-hidden className="hc-ix" />
                    {t("scanNow")}
                  </span>
                ) : touch ? (
                  t("hintTouch")
                ) : (
                  t("hint")
                )}
              </p>
              <button
                className="hc-b sec sm"
                onClick={() => view.current?.toggle()}
                type="button"
              >
                <RotateLeft aria-hidden className="hc-ix" />
                {faced ? t("turnBack") : e("seeCode")}
              </button>
            </div>
          )}
        </div>
      </div>
      <span aria-live="polite" className="sr-only">
        {copied ? t("copied") : ""}
      </span>
    </div>
  );
}
