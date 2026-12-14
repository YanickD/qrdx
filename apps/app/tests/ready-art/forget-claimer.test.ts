// Deleting an account keeps the ready-made designs it claimed claimed (their
// short links are never given to anyone else) but removes the account, and
// its own workspace when that goes too, from the design rows.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock(
  "@repo/database/schema",
  async () => (await import("../support/fake-db")).repoDatabase,
);

const { fakeDb } = await import("../support/fake-db");
const { ownWorkspaceId } = await import("@repo/auth/own-workspace-id");
const { forgetReadyArtClaimer } = await import(
  "@/lib/ready-art/forget-claimer"
);

const rows = () =>
  fakeDb.rows("readyArtDesign") as {
    id: string;
    status: string;
    slug: string;
    claimedByUserId: string | null;
    claimedByOrganizationId: string | null;
    claimedCodeId: string | null;
  }[];
const byId = (id: string) => rows().find((row) => row.id === id);

beforeEach(() => {
  fakeDb.resetAll();
  fakeDb.seed("readyArtDesign", [
    {
      id: "mine-own",
      slug: "aaaaaaa",
      status: "claimed",
      claimedByUserId: "u1",
      claimedByOrganizationId: ownWorkspaceId("u1"),
      claimedCodeId: "c1",
    },
    {
      id: "mine-team",
      slug: "bbbbbbb",
      status: "claimed",
      claimedByUserId: "u1",
      claimedByOrganizationId: "team-1",
      claimedCodeId: "c2",
    },
    {
      id: "theirs",
      slug: "ccccccc",
      status: "claimed",
      claimedByUserId: "u2",
      claimedByOrganizationId: ownWorkspaceId("u2"),
      claimedCodeId: "c3",
    },
  ]);
});

describe("forgetReadyArtClaimer", () => {
  it("removes the account and its own workspace, and keeps the designs claimed", async () => {
    await forgetReadyArtClaimer("u1", { ownWorkspaceGoes: true });
    expect(byId("mine-own")).toMatchObject({
      status: "claimed",
      slug: "aaaaaaa",
      claimedByUserId: null,
      claimedByOrganizationId: null,
      claimedCodeId: "c1",
    });
    // A team the account was in keeps its claim.
    expect(byId("mine-team")).toMatchObject({
      status: "claimed",
      claimedByUserId: null,
      claimedByOrganizationId: "team-1",
    });
    expect(byId("theirs")).toMatchObject({
      claimedByUserId: "u2",
      claimedByOrganizationId: ownWorkspaceId("u2"),
    });
  });

  it("keeps the own workspace when others stay in it", async () => {
    await forgetReadyArtClaimer("u1", { ownWorkspaceGoes: false });
    expect(byId("mine-own")).toMatchObject({
      claimedByUserId: null,
      claimedByOrganizationId: ownWorkspaceId("u1"),
    });
  });

  it("does nothing before the table exists", async () => {
    fakeDb.missing("readyArtDesign");
    await expect(
      forgetReadyArtClaimer("u1", { ownWorkspaceGoes: true }),
    ).resolves.toBeUndefined();
  });
});
