// @vitest-environment jsdom
// Art | Plain code on an AI art result (components/editor/art/art-view-toggle.tsx):
// one choice at a time, starting on the art; picking Plain code swaps the
// image for the plain code, the same square; picking the shown view again
// keeps it; the plain code is labelled for screen readers and drawn at
// once (here jsdom can't decode the image, so it stays where the server
// put the code).
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ArtViewToggle,
  PlainCodeImage,
  useArtView,
} from "@/components/editor/art/art-view-toggle";
import en from "@/messages/en.json";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const TEXT = "https://qrdx.dev/q/Ab3dE9x";
const copy = en.editor.art.artPrint;

function Result() {
  const view = useArtView();
  return (
    <>
      <ArtViewToggle state={view} />
      {view.view === "code" ? (
        <PlainCodeImage
          imageUrl="data:image/png;base64,AAAA"
          side={1024}
          text={TEXT}
        />
      ) : (
        <img alt="the art" src="data:image/png;base64,AAAA" />
      )}
    </>
  );
}

let container: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <Result />
      </NextIntlClientProvider>,
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const choices = () =>
  [...container.querySelectorAll(`[aria-label="${copy.view}"] button`)].map(
    (button) => ({
      label: button.textContent?.trim(),
      on: button.getAttribute("data-state") === "on",
      checked: button.getAttribute("aria-checked"),
      element: button as HTMLButtonElement,
    }),
  );

const pick = async (label: string) => {
  const choice = choices().find((item) => item.label === label);
  if (!choice) throw new Error(`No ${label} choice`);
  await act(async () => choice.element.click());
};

describe("Art | Plain code", () => {
  it("starts on the art, as a pair of radio choices", () => {
    expect(
      container
        .querySelector(`[aria-label="${copy.view}"]`)
        ?.getAttribute("role"),
    ).toBe("radiogroup");
    expect(
      choices().map(({ element }) => element.getAttribute("role")),
    ).toEqual(["radio", "radio"]);
    expect(
      choices().map(({ label, on, checked }) => [label, on, checked]),
    ).toEqual([
      [copy.art, true, "true"],
      [copy.plainCode, false, "false"],
    ]);
    expect(container.querySelector('img[alt="the art"]')).not.toBeNull();
    expect(container.querySelector("svg[role=img]")).toBeNull();
  });

  it("shows the plain code in the art's place, labelled, and back", async () => {
    await pick(copy.plainCode);
    expect(choices().map(({ on }) => on)).toEqual([false, true]);
    expect(container.querySelector('img[alt="the art"]')).toBeNull();
    const svg = container.querySelector("svg[role=img]");
    expect(svg?.getAttribute("aria-label")).toBe(
      copy.plainCodeAlt.replace("{text}", TEXT),
    );
    expect(svg?.getAttribute("viewBox")).toBe("0 0 1024 1024");
    expect(svg?.querySelector("path")?.getAttribute("d")).toMatch(
      /^M[\d.]+ [\d.]+h/,
    );

    await pick(copy.art);
    expect(choices().map(({ on }) => on)).toEqual([true, false]);
    expect(container.querySelector('img[alt="the art"]')).not.toBeNull();
  });

  it("keeps the view shown when it's picked again", async () => {
    await pick(copy.plainCode);
    await pick(copy.plainCode);
    expect(choices().map(({ on }) => on)).toEqual([false, true]);
    expect(container.querySelector("svg[role=img]")).not.toBeNull();
  });
});
