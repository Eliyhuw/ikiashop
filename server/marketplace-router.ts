import crypto from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, router } from "./_core/trpc";
import { ENV } from "./_core/env";
import {
  createCashOnDeliveryOrder,
  getProduct,
  isLegacyDbConfigured,
  listCategories,
  listSellerCatalog,
  listSellerCategories,
  listCustomerOrders,
  listProducts,
  listSellerOrders,
  listSellers,
  loginLegacy,
  updateOrderStatus,
} from "./legacy-db";

function requireLegacyDb() {
  if (!isLegacyDbConfigured()) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "La base marketplace n’est pas configurée côté serveur." });
  }
}

const legacyCookie = "ikiashop_legacy_session";
type LegacySession = { role: "customer" | "seller"; id: number; exp: number };

function sessionSecret() {
  const secret = ENV.cookieSecret || process.env.LEGACY_SESSION_SECRET;
  if (!secret) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "La session serveur n’est pas configurée." });
  return secret;
}

function sign(value: string) {
  return crypto.createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

function encodeSession(session: LegacySession) {
  const value = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${value}.${sign(value)}`;
}

function readSession(req: { headers: { cookie?: string } }): LegacySession | null {
  const raw = req.headers.cookie?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${legacyCookie}=`))?.slice(legacyCookie.length + 1);
  if (!raw) return null;
  const [value, signature] = raw.split(".");
  const expected = value ? sign(value) : "";
  if (!value || !signature || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const session = JSON.parse(Buffer.from(value, "base64url").toString()) as LegacySession;
    return session.exp > Date.now() ? session : null;
  } catch { return null; }
}

function setSession(ctx: { res: { cookie: (name: string, value: string, options: Record<string, unknown>) => void } }, role: LegacySession["role"], id: number) {
  ctx.res.cookie(legacyCookie, encodeSession({ role, id, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 }), {
    httpOnly: true, sameSite: "lax", secure: ENV.isProduction, maxAge: 1000 * 60 * 60 * 24 * 30,
  });
}

function requireSession(ctx: { req: { headers: { cookie?: string } } }, role: LegacySession["role"]) {
  const session = readSession(ctx.req);
  if (!session || session.role !== role) throw new TRPCError({ code: "UNAUTHORIZED", message: "Session Ikiashop requise" });
  return session;
}

export const marketplaceRouter = router({
  health: publicProcedure.query(async () => {
    requireLegacyDb();
    return { configured: true };
  }),
  categories: publicProcedure.query(async () => { requireLegacyDb(); return listCategories(); }),
  sellers: publicProcedure.query(async () => { requireLegacyDb(); return listSellers(); }),
  sellerCategories: publicProcedure.input(z.object({ sellerId: z.number().int().positive() })).query(async ({ input }) => {
    requireLegacyDb();
    return listSellerCategories(input.sellerId);
  }),
  sellerCatalog: publicProcedure.input(z.object({ sellerId: z.number().int().positive() })).query(async ({ input }) => {
    requireLegacyDb();
    return listSellerCatalog(input.sellerId);
  }),
  products: publicProcedure.input(z.object({
    search: z.string().trim().max(100).optional(),
    categoryId: z.number().int().positive().optional(),
    subcategoryId: z.number().int().positive().optional(),
    sellerId: z.number().int().positive().optional(),
  }).optional()).query(async ({ input }) => { requireLegacyDb(); return listProducts(input ?? {}); }),
  product: publicProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ input }) => {
    requireLegacyDb();
    const product = await getProduct(input.id);
    if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Produit introuvable" });
    return product;
  }),
  customerLogin: publicProcedure.input(z.object({ phone: z.string().trim().min(6).max(30), password: z.string().min(1).max(128) })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const user = await loginLegacy("customer", input.phone, input.password);
    if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Numéro ou mot de passe incorrect" });
    setSession(ctx, "customer", Number((user as unknown as { id: number }).id));
    return user;
  }),
  sellerLogin: publicProcedure.input(z.object({ login: z.string().trim().min(3).max(100), password: z.string().min(1).max(128) })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const seller = await loginLegacy("seller", input.login, input.password);
    if (!seller) throw new TRPCError({ code: "UNAUTHORIZED", message: "Identifiant ou mot de passe vendeur incorrect" });
    setSession(ctx, "seller", Number((seller as unknown as { id: number }).id));
    return seller;
  }),
  createOrder: publicProcedure.input(z.object({
    userId: z.number().int().positive(),
    paymentMethod: z.literal("livraison"),
    items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive().max(99), sellerId: z.number().int().positive() })).min(1).max(50),
  })).mutation(async ({ input, ctx }) => { requireLegacyDb(); const session = requireSession(ctx, "customer"); if (input.userId !== session.id) throw new TRPCError({ code: "FORBIDDEN", message: "Compte client non autorisé" }); return createCashOnDeliveryOrder(input); }),
  customerOrders: publicProcedure.input(z.object({ userId: z.number().int().positive() })).query(async ({ input, ctx }) => { requireLegacyDb(); const session = requireSession(ctx, "customer"); if (input.userId !== session.id) throw new TRPCError({ code: "FORBIDDEN", message: "Compte client non autorisé" }); return listCustomerOrders(input.userId); }),
  sellerOrders: publicProcedure.input(z.object({ sellerId: z.number().int().positive() })).query(async ({ input, ctx }) => { requireLegacyDb(); const session = requireSession(ctx, "seller"); if (input.sellerId !== session.id) throw new TRPCError({ code: "FORBIDDEN", message: "Compte vendeur non autorisé" }); return listSellerOrders(input.sellerId); }),
  updateOrderStatus: publicProcedure.input(z.object({ orderId: z.number().int().positive(), sellerId: z.number().int().positive(), status: z.string().trim().min(2).max(40) })).mutation(async ({ input, ctx }) => { requireLegacyDb(); const session = requireSession(ctx, "seller"); if (input.sellerId !== session.id) throw new TRPCError({ code: "FORBIDDEN", message: "Compte vendeur non autorisé" }); return updateOrderStatus(input.orderId, input.sellerId, input.status); }),
});
