import type { PendingSource } from "./storage";

export const MENU_ITEMS: {
  id: string;
  title: string;
  context: `${chrome.contextMenus.ContextType}`;
  source: PendingSource;
}[] = [
  {
    id: "qrdx-link",
    title: "QR code for this link",
    context: "link",
    source: "link",
  },
  {
    id: "qrdx-image",
    title: "QR code for this image",
    context: "image",
    source: "image",
  },
  {
    id: "qrdx-selection",
    title: "QR code for selected text",
    context: "selection",
    source: "selection",
  },
];

let menusCreated = false;

/**
 * Makes the menu items, once per start of the background script. onInstalled
 * and onStartup both call this, and both fire as the browser starts after a
 * browser update; run twice, both removeAll() calls finish before either
 * callback, and the second round of create() fails on duplicate ids.
 */
export function createMenus() {
  if (menusCreated) return;
  menusCreated = true;
  chrome.contextMenus.removeAll(() => {
    for (const item of MENU_ITEMS) {
      chrome.contextMenus.create({
        id: item.id,
        title: item.title,
        contexts: [item.context],
      });
    }
  });
}
