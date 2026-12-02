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

vi.mock("@/lib/utils/s3", () => ({
  deleteFromS3: vi.fn(async () => undefined),
}));

import * as profileRoute from "@/app/api/profile/route";
import * as profileImageRoute from "@/app/api/profile/image/route";
import { hashPassword } from "@/lib/utils/password";
import {
  consumeEmailVerificationToken,
  createEmailVerificationToken,
} from "@/lib/auth/email-verification";

const prisma = new PrismaClient();
const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const originalPassword = "CurrentPass1!";

let ownerId: string;
let workspaceId: string;

function asUser(id: string | null) {
  session.userId = id;
}

function put(body: unknown) {
  return new NextRequest("http://localhost/api/profile", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function putImage(body: unknown) {
  return new NextRequest("http://localhost/api/profile/image", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const basePayload = {
  firstName: "Avery",
  lastName: "Stone",
  email: `avery-${stamp}@example.test`,
  currentPassword: undefined as string | undefined,
  phone: "555-0123",
  companyName: "Stone Realty",
  websiteUrl: "https://stone.example.test",
  headshot: "https://example.test/headshot.jpg",
  companyLogo: "https://example.test/logo.png",
  facebookUrl: "https://facebook.com/stone",
  linkedinUrl: "https://linkedin.com/in/stone",
  instagramUrl: "https://instagram.com/stone",
  youtubeUrl: null,
  twitterUrl: null,
  pinterestUrl: null,
  vimeoUrl: null,
  tiktokUrl: null,
};

describe("profile update", () => {
  beforeAll(async () => {
    process.env.RESEND_API_KEY = "";
    const password = await hashPassword(originalPassword);
    const owner = await prisma.user.create({
      data: {
        email: `avery-${stamp}@example.test`,
        password,
        name: "Avery Stone",
        status: "ACTIVE",
        avatarUrl: null,
      },
      select: { id: true },
    });
    ownerId = owner.id;

    const workspace = await prisma.realtorWorkspace.create({
      data: {
        slug: `profile-ws-${stamp}`,
        name: "Stone Realty",
        ownerUserId: ownerId,
        email: `avery-${stamp}@example.test`,
        firstName: "Avery",
        lastName: "Stone",
      },
      select: { id: true },
    });
    workspaceId = workspace.id;

    await prisma.workspaceMembership.create({
      data: {
        workspaceId,
        userId: ownerId,
        role: "OWNER",
        permissions: ["MANAGE_LISTINGS", "GENERATE_MARKETING", "VIEW_LEADS", "VIEW_ANALYTICS", "PURCHASE_CREDITS"],
        status: "ACTIVE",
      },
    });
  });

  afterAll(async () => {
    await prisma.realtorWorkspace.deleteMany({ where: { id: workspaceId } });
    await prisma.user.deleteMany({ where: { id: ownerId } });
    await prisma.$disconnect();
  });

  beforeEach(() => asUser(ownerId));

  it("returns the owned workspace and user data", async () => {
    const res = await profileRoute.GET();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.user.id).toBe(ownerId);
    expect(data.workspace.id).toBe(workspaceId);
  });

  it("updates personal, branding, and social fields", async () => {
    const res = await profileRoute.PUT(put(basePayload));
    expect(res.status).toBe(200);

    const workspace = await prisma.realtorWorkspace.findUnique({
      where: { id: workspaceId },
    });
    expect(workspace?.phone).toBe("555-0123");
    expect(workspace?.companyName).toBe("Stone Realty");
    expect(workspace?.websiteUrl).toBe("https://stone.example.test");
    expect(workspace?.facebookUrl).toBe("https://facebook.com/stone");
    expect(workspace?.headshot).toBe("https://example.test/headshot.jpg");
    expect(workspace?.companyLogo).toBe("https://example.test/logo.png");

    const user = await prisma.user.findUnique({ where: { id: ownerId } });
    expect(user?.name).toBe("Avery Stone");
    expect(user?.avatarUrl).toBe("https://example.test/headshot.jpg");
  });

  it("requires the current password to change email", async () => {
    const newEmail = `avery-new-${stamp}@example.test`;
    const res = await profileRoute.PUT(
      put({ ...basePayload, email: newEmail, currentPassword: "wrong-password" })
    );
    expect(res.status).toBe(400);

    const user = await prisma.user.findUnique({ where: { id: ownerId } });
    expect(user?.email).toBe(`avery-${stamp}@example.test`);
  });

  it("requests a verified email change without switching the current email", async () => {
    const newEmail = `avery-new-${stamp}@example.test`;
    const res = await profileRoute.PUT(
      put({ ...basePayload, email: newEmail, currentPassword: originalPassword })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.emailChangePending).toBe(true);
    expect(data.verificationEmailSent).toBe(false);

    const user = await prisma.user.findUnique({ where: { id: ownerId } });
    const workspace = await prisma.realtorWorkspace.findUnique({
      where: { id: workspaceId },
    });
    expect(user?.email).toBe(`avery-${stamp}@example.test`);
    expect(user?.pendingEmail).toBe(newEmail.toLowerCase());
    expect(workspace?.email).toBe(`avery-${stamp}@example.test`);
  });

  it("applies the pending email only after the token is verified", async () => {
    const newEmail = `avery-new-${stamp}@example.test`;
    const token = await createEmailVerificationToken(ownerId);
    const result = await consumeEmailVerificationToken(token);
    expect(result).toEqual({ userId: ownerId, emailChanged: true });

    const user = await prisma.user.findUnique({ where: { id: ownerId } });
    const workspace = await prisma.realtorWorkspace.findUnique({
      where: { id: workspaceId },
    });
    expect(user?.email).toBe(newEmail.toLowerCase());
    expect(user?.pendingEmail).toBeNull();
    expect(workspace?.email).toBe(newEmail.toLowerCase());
  });

  it("rejects an email already used by another account", async () => {
    const other = await prisma.user.create({
      data: {
        email: `other-${stamp}@example.test`,
        password: "x",
        name: "Other",
        status: "ACTIVE",
      },
    });

    const res = await profileRoute.PUT(
      put({
        ...basePayload,
        email: other.email,
        currentPassword: originalPassword,
      })
    );
    expect(res.status).toBe(409);

    await prisma.user.delete({ where: { id: other.id } });
  });

  it("rejects invalid social URLs", async () => {
    const res = await profileRoute.PUT(
      put({ ...basePayload, facebookUrl: "facebook.com/stone" })
    );
    expect(res.status).toBe(400);
  });

  it("saves a headshot immediately without the profile form", async () => {
    const url = `https://example.test/headshot-${stamp}.png`;
    const res = await profileImageRoute.PUT(
      putImage({ kind: "headshot", url })
    );
    expect(res.status).toBe(200);

    const user = await prisma.user.findUnique({ where: { id: ownerId } });
    const workspace = await prisma.realtorWorkspace.findUnique({
      where: { id: workspaceId },
    });
    expect(user?.avatarUrl).toBe(url);
    expect(workspace?.headshot).toBe(url);
  });

  it("saves an agency logo immediately without the profile form", async () => {
    const url = `https://example.test/logo-${stamp}.png`;
    const res = await profileImageRoute.PUT(
      putImage({ kind: "logo", url })
    );
    expect(res.status).toBe(200);

    const workspace = await prisma.realtorWorkspace.findUnique({
      where: { id: workspaceId },
    });
    expect(workspace?.companyLogo).toBe(url);
  });

  it("removes an image immediately", async () => {
    const res = await profileImageRoute.PUT(
      putImage({ kind: "headshot", url: null })
    );
    expect(res.status).toBe(200);

    const user = await prisma.user.findUnique({ where: { id: ownerId } });
    const workspace = await prisma.realtorWorkspace.findUnique({
      where: { id: workspaceId },
    });
    expect(user?.avatarUrl).toBeNull();
    expect(workspace?.headshot).toBeNull();
  });

  it("updates only the requested card section", async () => {
    const before = await prisma.realtorWorkspace.findUnique({
      where: { id: workspaceId },
    });

    const res = await profileRoute.PUT(
      put({
        section: "social",
        firstName: "Avery",
        lastName: "Stone",
        email: before?.email || `avery-${stamp}@example.test`,
        facebookUrl: `https://facebook.com/social-${stamp}`,
        companyName: "Should Not Change",
      })
    );
    expect(res.status).toBe(200);

    const after = await prisma.realtorWorkspace.findUnique({
      where: { id: workspaceId },
    });
    expect(after?.facebookUrl).toBe(`https://facebook.com/social-${stamp}`);
    expect(after?.companyName).toBe(before?.companyName);
  });
});
