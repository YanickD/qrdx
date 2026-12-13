// The context-menu items (src/menus.ts). The background makes them on
// onInstalled and on onStartup, and both fire as the browser starts after a
// browser update.
import assert from "node:assert/strict";
import { test } from "node:test";

interface CreateProperties {
  id: string;
  contexts: string[];
}

// The calls as Chrome handled them in the 12 Dec 2026 runs: each one is
// handled in order and answered later (the background talks to the browser
// over IPC), and an id that exists already is an error.
function fakeBrowser() {
  const items = new Map<string, string[]>();
  const errors: string[] = [];
  const later = (work: () => void) => setTimeout(work, 0);
  (globalThis as { chrome?: unknown }).chrome = {
    contextMenus: {
      removeAll(callback: () => void) {
        later(() => {
          items.clear();
          later(callback);
        });
      },
      create({ id, contexts }: CreateProperties) {
        later(() => {
          if (items.has(id)) {
            errors.push(`Cannot create item with duplicate id ${id}`);
          } else {
            items.set(id, contexts);
          }
        });
      },
    },
  };
  return { items, errors };
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 50));

// Each import with a new query is a fresh copy of the module: a new start of
// the background script.
const backgroundStart = (start: number) =>
  import(`../src/menus.ts?start=${start}`) as Promise<
    typeof import("../src/menus.ts")
  >;

const EXPECTED = [
  ["qrdx-link", ["link"]],
  ["qrdx-image", ["image"]],
  ["qrdx-selection", ["selection"]],
];

test("onInstalled and onStartup at one start make each item once", async () => {
  const browser = fakeBrowser();
  const { createMenus } = await backgroundStart(1);
  // The browser hands the waking background both events, one after the other.
  createMenus();
  createMenus();
  await settled();
  assert.deepEqual(browser.errors, []);
  assert.deepEqual([...browser.items], EXPECTED);
});

test("the next start makes them again", async () => {
  const browser = fakeBrowser();
  (await backgroundStart(2)).createMenus();
  await settled();
  browser.items.clear(); // Safari forgets them when it quits.
  (await backgroundStart(3)).createMenus();
  await settled();
  assert.deepEqual(browser.errors, []);
  assert.deepEqual([...browser.items], EXPECTED);
});
