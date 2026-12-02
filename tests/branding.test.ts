import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { PrismaClient } from "@prisma/client";

const session = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock("@/lib/auth/auth", () => ({
  auth: async () => (session.userId ? { user: { id: session.userId } } : null),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));

import * as brandingRoute from "@/app/api/workspace/branding/route";

const prisma = new PrismaClient();
const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

let ownerId: string;
let assistantId: string;
let workspaceId: string;

function asUser(userId: string | null) {
  session.userId = userId;
}

function request(body: unknown) {
  return new NextRequest("http://localhost/api/workspace/branding", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("agency branding permissions", () => {
  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        email: `brand-owner-${stamp}@example.test`,
        password: "x",
        name: "Brand Owner",
        status: "ACTIVE",
      },
      select: { id: true },
    });
    const assistant = await prisma.user.create({
      data: {
        email: `brand-assistant-${stamp}@example.test`,
        password: "x",
        name: "Brand Assistant",
        status: "ACTIVE",
      },
      select: { id: true },
    });
    ownerId = owner.id;
    assistantId = assistant.id;

    const workspace = await prisma.realtorWorkspace.create({
      data: {
        slug: `brand-ws-${stamp}`,
        name: "Brand Workspace",
        ownerUserId: ownerId,
        email: `brand-owner-${stamp}@example.test`,
      },
      select: { id: true },
    });
    workspaceId = workspace.id;

    await prisma.workspaceMembership.createMany({
      data: [
        {
          workspaceId,
          userId: ownerId,
          role: "OWNER",
          permissions: ["MANAGE_LISTINGS"],
          status: "ACTIVE",
        },
        {
          workspaceId,
          userId: assistantId,
          role: "ASSISTANT",
          permissions: ["MANAGE_LISTINGS"],
          status: "ACTIVE",
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.realtorWorkspace.deleteMany({ where: { id: workspaceId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, assistantId] } } });
    await prisma.$disconnect();
  });

  beforeEach(() => asUser(null));

  it("lets the workspace owner set and clear the agency logo", async () => {
    asUser(ownerId);
    const logo = `https://example.test/logo-${stamp}.png`;

    let res = await brandingRoute.PUT(
      request({ workspaceId, companyLogo: logo })
    );
    expect(res.status).toBe(200);
    expect((await prisma.realtorWorkspace.findUnique({ where: { id: workspaceId } }))?.companyLogo).toBe(logo);

    res = await brandingRoute.PUT(
      request({ workspaceId, companyLogo: null })
    );
    expect(res.status).toBe(200);
    expect((await prisma.realtorWorkspace.findUnique({ where: { id: workspaceId } }))?.companyLogo).toBeNull();
  });

  it("blocks assistants from changing the agency logo", async () => {
    asUser(assistantId);
    const res = await brandingRoute.PUT(
      request({
        workspaceId,
        companyLogo: `https://example.test/assistant-${stamp}.png`,
      })
    );
    expect(res.status).toBe(403);
  });

  it("rejects an invalid logo URL", async () => {
    asUser(ownerId);
    const res = await brandingRoute.PUT(
      request({ workspaceId, companyLogo: "not-a-url" })
    );
    expect(res.status).toBe(400);
  });

  it("rejects unauthenticated requests", async () => {
    asUser(null);
    const res = await brandingRoute.PUT(
      request({ workspaceId, companyLogo: null })
    );
    expect(res.status).toBe(401);
  });
});
