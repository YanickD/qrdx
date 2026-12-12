import { createMenus, MENU_ITEMS } from "./menus";
import { type PendingSource, setPendingValue } from "./storage";

const FALLBACK_WINDOW = { width: 640, height: 600 };

chrome.runtime.onInstalled.addListener(createMenus);
// Safari forgets extension menus when it quits, so make them again whenever the
// browser starts.
chrome.runtime.onStartup.addListener(createMenus);

function valueFor(
  info: chrome.contextMenus.OnClickData,
  source: PendingSource
): string | undefined {
  if (source === "link") return info.linkUrl;
  if (source === "image") return info.srcUrl;
  return info.selectionText;
}

chrome.contextMenus.onClicked.addListener((info) => {
  const item = MENU_ITEMS.find((menuItem) => menuItem.id === info.menuItemId);
  const value = item ? valueFor(info, item.source)?.trim() : undefined;
  if (!(item && value)) return;

  // Don't await before openPopup(): it must run while the click still counts as a
  // user gesture. The popup also listens for this value in case it lands late.
  setPendingValue(value, item.source).catch(() => undefined);
  chrome.action.openPopup().catch(() =>
    // openPopup() is unavailable before Chrome 127 and when no window is focused.
    chrome.windows.create({
      url: chrome.runtime.getURL("popup.html"),
      type: "popup",
      ...FALLBACK_WINDOW,
    })
  );
});
