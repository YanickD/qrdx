"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  decodeSceneHash,
  decodeSceneQuery,
  encodeSceneHash,
  encodeSceneQuery,
} from "@/lib/scene-link";
import { defaultChoice, type SceneChoice } from "./catalog";
import {
  SceneView,
  type SceneViewHandle,
  type TurnPhase,
} from "./qr-scenes-view";
import type { FrameRect } from "./stage";

// The framed scene (app/(app)/(embed)/playground/scenes/embed): the stage filling the frame,
// a click or Space turns it, and a small link back to the editor.

export function SceneEmbed() {
  const t = useTranslations("qrScenes.tool");
  const s = useTranslations("qrScenes.share");
  const names = useTranslations("qrScenes.scenes");
  const hintId = useId();
  const [choice, setChoice] = useState<SceneChoice>(defaultChoice());
  const [link, setLink] = useState<string>(CANONICAL_ORIGIN);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<TurnPhase>("angle");
  const [frame, setFrame] = useState<FrameRect | null>(null);
  const [reduced, setReduced] = useState(false);
  const view = useRef<SceneViewHandle | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = () => {
      setChoice(decodeSceneQuery(window.location.search));
      const shared = decodeSceneHash(window.location.hash);
      if (shared.link) setLink(shared.link);
      setReady(true);
    };
    read();
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  // The whole frame, less a strip for the link back
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => {
      const box = stage.getBoundingClientRect();
      setFrame({ x: 8, y: 8, width: box.width - 16, height: box.height - 36 });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // Space turns it when the frame has focus. The canvas turns itself on
  // Space and Enter when the focus is on it (and marks the event handled):
  // turning it here as well would turn it straight back
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " || event.repeat || event.defaultPrevented) return;
      event.preventDefault();
      view.current?.toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onUnavailable = useCallback(() => undefined, []);
  const editor = `${CANONICAL_ORIGIN}/playground/scenes${encodeSceneQuery(choice)}${encodeSceneHash({ link })}`;

  return (
    <div className="qs-embed" data-turn-phase={phase} ref={stageRef}>
      {ready && (
        <SceneView
          choice={choice}
          faced={frame}
          frame={frame}
          handleRef={view}
          hintId={hintId}
          link={link}
          onPhase={setPhase}
          onUnavailable={onUnavailable}
          reduced={reduced}
          sceneName={names(`${choice.scene}.name`)}
        />
      )}
      <p className="sr-only" id={hintId}>
        {t("hint")}
      </p>
      <a className="qs-made" href={editor} rel="noopener" target="_blank">
        {s("madeWith")}
      </a>
    </div>
  );
}
