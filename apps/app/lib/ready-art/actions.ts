"use server";

import { auth } from "@repo/auth/server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { destinationUrlSchema } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { HttpError } from "@/lib/http-error";
import { can } from "@/lib/permissions";
import {
  claimReadyArt,
  getReadyArt,
  getReadyArtAllowance,
} from "@/lib/ready-art/server";
import type { ReadyArtAllowance } from "@/lib/ready-art/shared";
import { workspaceHref } from "@/lib/workspace-paths";
import { findWorkspaceById, listWorkspaces, shutsOut } from "@/lib/workspaces";

// The design page's signed-in parts (the page itself is cached for everyone,
// so the viewer's state comes from here): the viewer's workspaces with what
// each may still claim, and the claim itself. Errors come back as codes the
// dialog says in the page's language.

export interface ReadyArtWorkspace {
  id: string;
  name: string;
  slug: string;
  canCreate: boolean;
  allowance: ReadyArtAllowance;
}

export type ReadyArtViewer =
  | { signedIn: false }
  | {
      signedIn: true;
      workspaces: ReadyArtWorkspace[];
      /** The viewer's workspace claimed it */
      owned: {
        workspace: string;
        codeHref: string;
        downloadHref: string;
      } | null;
    };

export type ReadyArtClaimErrorCode =
  | "taken"
  | "allowance"
  | "codeLimit"
  | "destination"
  | "forbidden"
  | "generic";

export type ClaimOutcome =
  | { ok: true; workspace: string; codeHref: string }
  | { ok: false; error: ReadyArtClaimErrorCode };

async function sessionUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return (session?.user?.id as string | undefined) ?? null;
}

export async function readyArtViewer(slug: string): Promise<ReadyArtViewer> {
  const userId = await sessionUserId();
  if (!userId) return { signedIn: false };
  const [design, all] = await Promise.all([
    getReadyArt(slug),
    listWorkspaces(userId),
  ]);
  const open = [];
  for (const workspace of all) {
    if (!(await shutsOut(userId, workspace))) open.push(workspace);
  }
  const workspaces = await Promise.all(
    open.map(async (workspace) => ({
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      canCreate: can(workspace.role, "content.write"),
      allowance: await getReadyArtAllowance({
        userId,
        organizationId: workspace.id,
      }),
    })),
  );
  const owner =
    design?.status === "claimed"
      ? open.find(
          (workspace) => workspace.id === design.claimedByOrganizationId,
        )
      : undefined;
  return {
    signedIn: true,
    workspaces,
    owned:
      owner && design?.claimedCodeId
        ? {
            workspace: owner.name,
            codeHref: workspaceHref(
              owner.slug,
              `/codes/${design.claimedCodeId}`,
            ),
            downloadHref: `/ready-art/${encodeURIComponent(design.id)}/full`,
          }
        : null,
  };
}

const ERROR_CODES: Record<string, ReadyArtClaimErrorCode> = {
  READY_ART_TAKEN: "taken",
  READY_ART_ALLOWANCE_USED: "allowance",
  LIMIT_REACHED: "codeLimit",
  FORBIDDEN: "forbidden",
  UNSAFE_DESTINATION: "destination",
  INVALID_URL: "destination",
};

export async function claimReadyArtAction(input: {
  slug: string;
  workspaceId: string;
  destinationUrl?: string;
}): Promise<ClaimOutcome> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, error: "forbidden" };
  const workspace = await findWorkspaceById(userId, String(input.workspaceId));
  if (!workspace || (await shutsOut(userId, workspace))) {
    return { ok: false, error: "forbidden" };
  }
  let destinationUrl: string | undefined;
  if (input.destinationUrl?.trim()) {
    const parsed = destinationUrlSchema.safeParse(input.destinationUrl);
    if (!parsed.success) return { ok: false, error: "destination" };
    destinationUrl = parsed.data;
  }
  try {
    const { codeId } = await claimReadyArt(
      { userId, organizationId: workspace.id, role: workspace.role },
      { slug: String(input.slug), destinationUrl },
    );
    revalidatePath("/[lang]/ai/art/gallery/[slug]", "page");
    revalidatePath("/[lang]/ai/art/gallery", "page");
    return {
      ok: true,
      workspace: workspace.name,
      codeHref: workspaceHref(workspace.slug, `/codes/${codeId}`),
    };
  } catch (error) {
    if (error instanceof HttpError && ERROR_CODES[error.code]) {
      return {
        ok: false,
        error: ERROR_CODES[error.code] as ReadyArtClaimErrorCode,
      };
    }
    console.error(
      JSON.stringify({
        event: "ready_art.claim_failed",
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    return { ok: false, error: "generic" };
  }
}
