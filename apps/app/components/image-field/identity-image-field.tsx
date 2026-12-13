"use client";

import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { Input } from "@repo/design-system/components/ui/input";
import { Edit2, Link21, More, Trash } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  type DragEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";

/**
 * An identity image (a workspace's logo, a person's picture, a client
 * brand's logo) where the image itself is the control: hovering it or
 * focusing it shows "Change", a click opens the file picker, dropping an
 * image file on it uploads it (a dashed blue edge while one is dragged
 * over). "Use an image URL" and "Remove" sit in a small menu at its corner
 * (a right-click opens it too). Where uploads aren't set up on the server
 * the click opens the URL entry instead, and without a URL path either the
 * image is shown as it is. The callers keep their own upload code, server
 * actions and square crop: this only draws the controls
 * (styles/clean-settings-cards.css, .qx-img).
 */
export function IdentityImageField({
  picture,
  hasImage,
  shape = "square",
  canUpload,
  accept,
  onFile,
  onUrl,
  onRemove,
  busy = false,
  error,
  hint,
  urlLabel,
  urlMaxLength,
  disabled = false,
}: {
  /** The image, or the initial on the kit's grey, filling the square */
  picture: ReactNode;
  hasImage: boolean;
  /** "circle" for a person's picture */
  shape?: "square" | "circle";
  canUpload: boolean;
  /** The file input's accept list */
  accept: string;
  onFile: (file: File) => void;
  /** An https image URL instead of an upload; left out where there's none */
  onUrl?: (url: string) => Promise<boolean> | boolean;
  /** Shown in the menu only while there's an image */
  onRemove?: () => void;
  /** An upload, a URL or a removal in flight */
  busy?: boolean;
  /** One line under the square */
  error?: string | null;
  /** The size hint, one short line */
  hint?: ReactNode;
  /** With onUrl: the URL field's accessible name ("Logo image URL") */
  urlLabel?: string;
  urlMaxLength?: number;
  disabled?: boolean;
}) {
  const t = useTranslations("app.workspaces.imageField");
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [urlOpen, setUrlOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [urlBusy, setUrlBusy] = useState(false);

  const off = disabled || busy;
  const canUrl = Boolean(onUrl);
  // What a click on the image does: the picker, or the URL entry without uploads.
  const editable = !disabled && (canUpload || canUrl);
  const showRemove = hasImage && Boolean(onRemove);
  const menuItems = (canUpload && canUrl) || showRemove;

  const pick = () => {
    if (off) return;
    if (canUpload) inputRef.current?.click();
    else if (canUrl) setUrlOpen(true);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (off || !canUpload) return;
    const file = [...event.dataTransfer.files].find((item) =>
      item.type.startsWith("image/"),
    );
    if (file) onFile(file);
  };

  // A group, not a form: the field can sit inside a caller's form.
  const submitUrl = async () => {
    if (!(onUrl && url.trim()) || urlBusy) return;
    setUrlBusy(true);
    try {
      if (await onUrl(url.trim())) {
        setUrlOpen(false);
        setUrl("");
      }
    } finally {
      setUrlBusy(false);
    }
  };

  return (
    <div className="qx-img-field space-y-2">
      <div className="qx-img" data-shape={shape}>
        {editable ? (
          <button
            aria-busy={busy || undefined}
            aria-describedby={hint ? `${id}-hint` : undefined}
            aria-label={t("chooseAnImage")}
            className="qx-img-btn"
            data-drag={dragging ? "" : undefined}
            disabled={off}
            onClick={pick}
            onContextMenu={(event) => {
              if (!menuItems || off) return;
              event.preventDefault();
              setMenuOpen(true);
            }}
            onDragEnter={(event) => {
              if (!canUpload || off) return;
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                setDragging(false);
              }
            }}
            onDragOver={(event) => {
              if (!canUpload || off) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDrop={onDrop}
            type="button"
          >
            {picture}
            <span aria-hidden className="qx-img-ov">
              <Edit2 />
              {t("change")}
            </span>
            {busy && (
              <span aria-hidden className="qx-img-busy">
                <i />
              </span>
            )}
          </button>
        ) : (
          <span className="qx-img-btn" data-static="">
            {picture}
          </span>
        )}
        {menuItems && !disabled && (
          <DropdownMenu onOpenChange={setMenuOpen} open={menuOpen}>
            <DropdownMenuTrigger asChild>
              <button
                aria-label={t("imageOptions")}
                className="qx-img-more"
                disabled={off}
                type="button"
              >
                <More aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="bottom">
              {canUpload && canUrl && (
                <DropdownMenuItem onSelect={() => setUrlOpen(true)}>
                  <Link21 aria-hidden />
                  {t("useAnImageUrl")}
                </DropdownMenuItem>
              )}
              {showRemove && (
                <DropdownMenuItem onSelect={() => onRemove?.()}>
                  <Trash aria-hidden />
                  {t("remove")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {canUpload && (
          <input
            accept={accept}
            className="sr-only"
            disabled={off}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onFile(file);
            }}
            ref={inputRef}
            tabIndex={-1}
            type="file"
          />
        )}
      </div>

      {urlOpen && canUrl && (
        <div className="flex max-w-md flex-col gap-2 sm:flex-row">
          <Input
            aria-label={urlLabel}
            autoComplete="off"
            // biome-ignore lint/a11y/noAutofocus: opened on purpose from the image or its menu
            autoFocus
            disabled={off || urlBusy}
            inputMode="url"
            maxLength={urlMaxLength}
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void submitUrl();
              }
            }}
            placeholder="https://example.com/logo.png"
            type="url"
            value={url}
          />
          <div className="flex shrink-0 gap-2">
            <Button
              disabled={off || urlBusy || !url.trim()}
              onClick={() => void submitUrl()}
              size="sm"
              type="button"
              variant="outline"
            >
              {urlBusy && <ModuleOrbit aria-hidden />}
              {t("use")}
            </Button>
            <Button
              onClick={() => {
                setUrlOpen(false);
                setUrl("");
              }}
              size="sm"
              type="button"
              variant="ghost"
            >
              {t("cancel")}
            </Button>
          </div>
        </div>
      )}

      {error ? (
        <p className="text-destructive text-xs" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p className="qs-help text-muted-foreground text-xs" id={`${id}-hint`}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}
