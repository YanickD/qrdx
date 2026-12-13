"use client";

import { CANONICAL_HOST } from "@repo/config";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { SceneId } from "./scenes";

/** A still picture of each scene (public/images/qr-scenes, 1200 × 1200), drawn for qrdx.dev. */
export const sceneExampleSrc = (scene: SceneId) =>
  `/images/qr-scenes/${scene}-example.webp`;

/**
 * The /qr-scenes page without WebGL: the visitor's own plain code (an SVG
 * of their link, from the engine) and a still picture of the scene, which
 * is an example drawn for qrdx.dev and says so.
 */
export function SceneFallback({
  link,
  scene,
  sceneName,
}: {
  link: string;
  scene: SceneId;
  sceneName: string;
}) {
  const t = useTranslations("qrScenes.tool");
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setCode(null);
    import("./qr-scenes-code")
      .then(({ getQRCodeDataUrl, plainCodeProps }) =>
        getQRCodeDataUrl(plainCodeProps(link), "svg", {
          width: 1024,
          height: 1024,
        }),
      )
      .then(
        (url) => {
          if (!cancelled) setCode(url);
        },
        (error: unknown) => {
          console.error("qr-scenes: the plain code wasn't drawn", error);
        },
      );
    return () => {
      cancelled = true;
    };
  }, [link]);

  return (
    <div className="flex flex-col gap-4" data-scene-fallback="">
      <div className="border border-[var(--hc-line2)] bg-[var(--hc-bg)]">
        {code ? (
          <img
            alt={t("fallbackCode")}
            className="block aspect-square w-full"
            data-plain-code=""
            height={1024}
            src={code}
            width={1024}
          />
        ) : (
          <div aria-hidden className="aspect-square w-full" />
        )}
      </div>
      <p className="text-[14px] leading-[22px] text-[var(--hc-mute)]">
        {t("fallbackNote")}
      </p>
      <figure className="flex items-center gap-4 border border-[var(--hc-line2)] bg-[var(--hc-bg)] p-3">
        <img
          alt={sceneName}
          className="size-[112px] shrink-0 object-cover sm:size-[144px]"
          decoding="async"
          height={1200}
          loading="lazy"
          src={sceneExampleSrc(scene)}
          width={1200}
        />
        <figcaption className="text-[13.5px] leading-[20px] text-[var(--hc-mute)]">
          {t("fallbackExample", { host: CANONICAL_HOST })}
        </figcaption>
      </figure>
    </div>
  );
}
