"use client";

import { toast } from "@repo/design-system";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { setQrCodeNotes } from "@/actions/bulk-codes";
import { DomainPicker } from "@/app/(app)/dashboard/codes/_components/domain-picker";
import { PathAliasesField } from "@/app/(app)/dashboard/codes/_components/path-aliases-field";
import {
  SlugField,
  useSlugCheck,
} from "@/app/(app)/dashboard/codes/_components/slug-field";
import type { TagRow } from "@/app/(app)/dashboard/codes/_lib/organize";
import {
  type FolderRow,
  MAX_NOTES_LENGTH,
} from "@/app/(app)/dashboard/codes/_lib/organize-shared";
import type { QrCodeListItem } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import type { DomainOptions } from "@/app/(app)/dashboard/domains/_lib/domains";
import {
  FolderField,
  TagsField,
} from "@/components/code-builder/builder-organize";
import { savedCodeState } from "@/components/code-builder/in-place";
import { builderServices } from "@/components/code-builder/services";
import { submitUpdate } from "@/components/code-builder/submit";
import type { BuilderFields } from "@/components/code-builder/types";
import {
  checkDestination,
  fieldsEqual,
  MAX_TITLE_LENGTH,
} from "@/components/code-builder/validation";
import { AccountSourcePicker } from "@/components/data-connections/source-picker";
import { InfoHint } from "@/components/help/info-hint";
import { ViewOnlyNotice } from "@/components/workspaces/view-only";
import { SHORT_LINK_BASE } from "@/lib/short-links";
import { soundEvent } from "@/lib/sound/emit";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";

/** What the form picks from: the workspace's folders, tags and domains. */
export interface CodeFormData {
  /** null when they couldn't load */
  folders: FolderRow[] | null;
  tags: TagRow[] | null;
  /** Custom domains and back-half rights; null when they couldn't load */
  domains: DomainOptions | null;
  /** What couldn't load, in words for the form */
  problems: string[];
}

type FormError = {
  code: string;
  message: string;
  field: "destination" | "slug" | "domain" | "form";
};

function fieldsFromCode(code: QrCodeListItem): BuilderFields {
  return {
    destination: code.destinationUrl,
    title: code.title ?? "",
    domainId: code.domain?.id ?? null,
    slug: code.slug,
    folderId: code.folderId ?? null,
    tagIds: code.tags.map((tag) => tag.id),
    // The design is edited in the playground (the QR tile's pencil).
    style: null,
  };
}

/** A label over its control, the form's one row shape. */
function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-center gap-1.5">
        {htmlFor ? (
          <Label htmlFor={htmlFor}>{label}</Label>
        ) : (
          <p className="text-sm leading-none font-medium">{label}</p>
        )}
        {hint}
      </div>
      {children}
    </div>
  );
}

/**
 * A code's page is its edit form (the code builder's edit dialog, in
 * place): what it opens, its short link, title, folder, tags and notes, and
 * `options` (the option chips) under them. One Save shows once something
 * changed, beside Discard; it writes through the builder's own actions
 * (submitUpdate: updateQrCode, moveQrCodes, setQrCodeTags) and the notes
 * dialog's (setQrCodeNotes). Read-only roles and frozen codes see the
 * fields disabled: the server refuses those saves anyway.
 */
export function CodeEditForm({
  code,
  data,
  editable,
  readOnly,
  opens,
  options,
  footnote,
}: {
  code: QrCodeListItem;
  data: CodeFormData;
  /** Can write and the code isn't frozen */
  editable: boolean;
  /** Viewers and billing members (no content.write) */
  readOnly: boolean;
  /** A hosted page code: what scans open, in place of the destination */
  opens?: ReactNode;
  /** The option chips (CodeOptionChips) */
  options: ReactNode;
  /** "Created by …", under the form */
  footnote?: ReactNode;
}) {
  const t = useTranslations("app.dashboard.codes.codeForm");
  // The edit dialog's words for the same moments (saved, link changed).
  const tBuilder = useTranslations("codeBuilder.codeBuilderModal");
  const heldT = useTranslations("editor.dynamicLinkToggle");
  const locale = useLocale();
  const router = useRouter();
  const openGetProDialog = useGetProDialogStore(
    (state) => state.openGetProDialog,
  );
  const [initial, setInitial] = useState(() => fieldsFromCode(code));
  const [fields, setFields] = useState(initial);
  const [initialNotes, setInitialNotes] = useState(code.notes ?? "");
  const [notes, setNotes] = useState(initialNotes);
  const [error, setError] = useState<FormError | null>(null);
  const [showDestinationError, setShowDestinationError] = useState(false);
  const [createdTags, setCreatedTags] = useState<TagRow[]>([]);
  const [isPending, startTransition] = useTransition();
  const destinationRef = useRef<HTMLInputElement>(null);

  // A save elsewhere (the dialog from the codes list, another tab) brings
  // new values; a form with nothing typed takes them.
  const serverFields = fieldsFromCode(code);
  const serverKey = JSON.stringify([serverFields, code.notes ?? ""]);
  const lastServerKey = useRef(serverKey);
  const notesDirty = notes.trim() !== initialNotes.trim();
  const dirty = !fieldsEqual(initial, fields) || notesDirty;
  useEffect(() => {
    if (serverKey === lastServerKey.current) return;
    lastServerKey.current = serverKey;
    if (dirty) return;
    const [nextFields, nextNotes] = JSON.parse(serverKey) as [
      BuilderFields,
      string,
    ];
    setInitial(nextFields);
    setFields(nextFields);
    setInitialNotes(nextNotes);
    setNotes(nextNotes);
  }, [serverKey, dirty]);

  // Leaving with unsaved changes asks first (the browser's own prompt).
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const disabled = !editable || isPending;
  const isPage = code.kind === "page";
  const destination = checkDestination(fields.destination);
  const destinationMessage =
    error?.field === "destination"
      ? error.message
      : !isPage && showDestinationError && !destination.ok
        ? destination.message
        : null;

  const domainOptions = data.domains;
  const customSlugs = domainOptions?.customSlugs ?? false;
  const typedSlug = fields.slug.trim();
  const slugChanged = Boolean(typedSlug) && typedSlug !== code.slug;
  const slugStatus = useSlugCheck({
    slug: typedSlug,
    domainId: fields.domainId,
    codeId: code.id,
    unchanged: !slugChanged,
    enabled: customSlugs && editable,
  });
  const domainChanged = fields.domainId !== (code.domain?.id ?? null);
  const host =
    (fields.domainId &&
      domainOptions?.domains.find((item) => item.id === fields.domainId)
        ?.hostname) ||
    (fields.domainId && code.domain?.id === fields.domainId
      ? code.domain.hostname
      : null) ||
    null;
  const slugPrefix = host
    ? `${host}/`
    : `${domainOptions?.defaultHost ?? new URL(SHORT_LINK_BASE).host}/q/`;
  const tags = data.tags ? [...data.tags, ...createdTags] : null;

  const update = <K extends keyof BuilderFields>(
    key: K,
    value: BuilderFields[K],
  ) => {
    setFields((current) => ({ ...current, [key]: value }));
    setError((current) =>
      current &&
      ((key === "destination" && current.field === "destination") ||
        (key === "slug" && current.field === "slug") ||
        (key === "domainId" && current.field === "domain"))
        ? null
        : current,
    );
  };

  const discard = () => {
    setFields(initial);
    setNotes(initialNotes);
    setError(null);
    setShowDestinationError(false);
  };

  const save = (event?: FormEvent) => {
    event?.preventDefault();
    if (!(editable && dirty) || isPending) return;
    if (!isPage) {
      setShowDestinationError(true);
      if (!destination.ok) {
        soundEvent("error");
        destinationRef.current?.focus();
        return;
      }
    }
    if (slugChanged && slugStatus.state === "blocked") {
      setError({
        code: "INVALID_SLUG",
        message: slugStatus.message,
        field: "slug",
      });
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await submitUpdate(
        code,
        initial,
        fields,
        builderServices(locale),
        { organizationKnown: true },
      );
      if (!result.ok) {
        setError({ ...result.error, field: result.field });
        soundEvent("error");
        if (result.field === "destination") destinationRef.current?.focus();
        return;
      }
      const warnings = [...result.warnings];
      let savedNotes = initialNotes;
      if (notesDirty) {
        try {
          const noted = await setQrCodeNotes({ id: code.id, notes });
          if (noted.success) savedNotes = notes.trim();
          else
            warnings.push(t("notesNotSaved", { reason: noted.error.message }));
        } catch {
          warnings.push(t("notesNotSaved", { reason: t("noConnection") }));
        }
      }
      for (const warning of warnings) toast.error(warning);
      const saved = result.code;
      const next: BuilderFields = {
        ...fields,
        destination: saved.destinationUrl,
        title: saved.title ?? "",
        domainId: saved.domain?.id ?? null,
        slug: saved.slug,
      };
      setInitial(next);
      setFields(next);
      setInitialNotes(savedNotes);
      setNotes(savedNotes);
      setShowDestinationError(false);
      router.refresh();
      // Never "scans now open it" for a code that's switched off or paused.
      const state = savedCodeState(saved);
      if (state === "switched-off") {
        toast.warning(heldT("updateSwitchedOffTitle"), {
          description: heldT("updateSwitchedOffBody"),
        });
        return;
      }
      soundEvent("apply");
      toast.success(
        tBuilder("changesSaved"),
        saved.shortLink !== code.shortLink
          ? {
              description: tBuilder("downloadTheQrCodeAgain", {
                shortLink: saved.shortLink,
              }),
            }
          : state === "paused"
            ? { description: heldT("updatePausedBody") }
            : undefined,
      );
    });
  };

  return (
    <form className="space-y-3" noValidate onSubmit={save}>
      {readOnly && <ViewOnlyNotice>{t("viewOnly")}</ViewOnlyNotice>}
      {/* One panel: the fields, the options, and (once something changed)
          the save strip, which stays in view while the form scrolls. */}
      <div className="qc-panel qc-form">
        <div className="space-y-5 p-4 sm:p-5">
          {isPage ? (
            <Field label={t("opens")}>{opens}</Field>
          ) : (
            <Field
              hint={<InfoHint align="start" id="dynamic-destination" />}
              htmlFor="code-page-destination"
              label={t("destinationUrl")}
            >
              <Input
                aria-describedby={
                  destinationMessage ? "code-page-destination-error" : undefined
                }
                aria-invalid={destinationMessage ? true : undefined}
                disabled={disabled}
                id="code-page-destination"
                inputMode="url"
                maxLength={2048}
                onBlur={() => {
                  if (fields.destination.trim()) setShowDestinationError(true);
                }}
                onChange={(event) => update("destination", event.target.value)}
                placeholder="https://example.com/menu"
                ref={destinationRef}
                value={fields.destination}
              />
              {destinationMessage && (
                <p
                  className="text-destructive text-xs"
                  id="code-page-destination-error"
                >
                  {destinationMessage}
                </p>
              )}
              {editable && (
                <AccountSourcePicker
                  contentType="url"
                  onPick={(item) => update("destination", item.url)}
                />
              )}
            </Field>
          )}

          <div className="space-y-4">
            <DomainPicker
              current={code.domain}
              disabled={disabled}
              id="code-page-domain"
              onChange={(domainId) => update("domainId", domainId)}
              options={domainOptions}
              value={fields.domainId}
            />
            <SlugField
              allowed={customSlugs}
              disabled={disabled}
              editing
              id="code-page-slug"
              onChange={(slug) => update("slug", slug)}
              onUpgrade={openGetProDialog}
              pending={!domainOptions}
              prefix={slugPrefix}
              status={
                error?.field === "slug"
                  ? { state: "blocked", message: error.message }
                  : slugStatus
              }
              value={fields.slug}
            />
            {domainChanged && !slugChanged && (
              <p
                className={cn(
                  "p-3 text-sm",
                  code.domain?.verified || !code.defaultShortLink
                    ? "bg-destructive/10 text-destructive"
                    : "bg-muted",
                )}
              >
                {code.domain?.verified
                  ? code.defaultShortLink
                    ? tBuilder("qrCodesAlreadyPrintedWith", {
                        shortLink: code.shortLink,
                        defaultShortLink: code.defaultShortLink,
                      })
                    : tBuilder("qrCodesAlreadyPrintedWith2", {
                        shortLink: code.shortLink,
                      })
                  : tBuilder("theQrCodeChangesTo")}
              </p>
            )}
            {code.domain && !domainChanged && editable && (
              <PathAliasesField codeId={code.id} disabled={isPending} />
            )}
          </div>

          <Field htmlFor="code-page-title" label={t("title")}>
            <Input
              disabled={disabled}
              id="code-page-title"
              maxLength={MAX_TITLE_LENGTH}
              onChange={(event) => update("title", event.target.value)}
              placeholder={t("titlePlaceholder")}
              value={fields.title}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <FolderField
              disabled={disabled}
              folders={data.folders}
              id="code-page-folder"
              onChange={(folderId) => update("folderId", folderId)}
              value={fields.folderId}
            />
            <TagsField
              disabled={disabled}
              id="code-page-tags"
              onChange={(tagIds) => update("tagIds", tagIds)}
              onCreated={(tag) => setCreatedTags((list) => [...list, tag])}
              tags={tags}
              value={fields.tagIds}
            />
          </div>

          <Field htmlFor="code-page-notes" label={t("notes")}>
            <Textarea
              className="min-h-20 resize-y"
              disabled={disabled}
              id="code-page-notes"
              maxLength={MAX_NOTES_LENGTH}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={t("notesPlaceholder")}
              value={notes}
            />
          </Field>

          {data.problems.length > 0 && (
            <p className="text-muted-foreground text-xs" role="status">
              {data.problems.join(" ")}
            </p>
          )}
          {error?.field === "form" || error?.field === "domain" ? (
            <p
              className="bg-destructive/10 text-destructive p-3 text-sm"
              role="alert"
            >
              {error.message}
            </p>
          ) : null}
        </div>

        <div className="qc-form-opts space-y-2 px-4 py-4 sm:px-5">
          <p className="text-sm font-medium">{t("options")}</p>
          {options}
        </div>

        {dirty && editable && (
          <section aria-label={t("save")} className="qc-form-save">
            <p aria-live="polite" className="text-sm font-medium">
              {t("unsavedChanges")}
            </p>
            <div className="flex gap-2">
              <Button
                disabled={isPending}
                onClick={discard}
                size="sm"
                type="button"
                variant="ghost"
              >
                {t("discard")}
              </Button>
              <Button disabled={isPending} size="sm" type="submit">
                {isPending && <ModuleOrbit aria-hidden />}
                {t("save")}
              </Button>
            </div>
          </section>
        )}
      </div>
      {footnote}
    </form>
  );
}
