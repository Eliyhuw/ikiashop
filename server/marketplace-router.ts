import crypto from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, router } from "./_core/trpc";
import { ENV } from "./_core/env";
import { findForbiddenTerm } from "./content-rules";
import { UPLOAD_MIMES } from "./cloudinary";
import {
  cancelCustomerOrder,
  changeCustomerPassword,
  addSellerSubcategories,
  createSellerArticle,
  createSellerCategory,
  listSellerOwnCategories,
  listArticleFormOptions,
  uploadArticleImage,
  reportProduct,
  REPORT_REASONS,
  deleteSellerArticle,
  getSellerProfile,
  listSellerArticles,
  updateSellerArticle,
  updateSellerImage,
  updateSellerProfile,
  deleteCustomer,
  deleteSellerAccount,
  getCustomer,
  getProduct,
  isLegacyDbConfigured,
  listCategories,
  listCustomerOrders,
  listProducts,
  listSellerCatalog,
  listSellerCategories,
  listSellerOrders,
  listSellers,
  loginCustomer,
  loginSeller,
  ORDER_STATUSES,
  OrderError,
  placeOrder,
  registerCustomer,
  resetCustomerPasswordBySeller,
  updateCustomer,
  updateOrderStatus,
} from "./legacy-db";

function requireLegacyDb() {
  if (!isLegacyDbConfigured()) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "La base marketplace n’est pas configurée côté serveur." });
  }
}

// --- Session : jeton signé (HMAC) envoyé dans l'en-tête Authorization: Bearer <jeton>.
// Les cookies ne sont pas fiables entre l'app (Expo / autre domaine) et l'API.
type Session = { role: "customer" | "seller"; id: number; shopId?: number; exp: number };
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

function sessionSecret() {
  const secret = ENV.cookieSecret || process.env.LEGACY_SESSION_SECRET;
  if (!secret) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "La session serveur n’est pas configurée." });
  return secret;
}

function sign(value: string) {
  return crypto.createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

function issueToken(role: Session["role"], id: number, shopId?: number | null) {
  const value = Buffer.from(JSON.stringify({ role, id, ...(shopId ? { shopId } : {}), exp: Date.now() + SESSION_TTL_MS } satisfies Session)).toString("base64url");
  return `${value}.${sign(value)}`;
}

function readSession(req: { headers: Headers }): Session | null {
  const header = req.headers.authorization;
  const raw = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!raw) return null;
  const [value, signature] = raw.split(".");
  const expected = value ? sign(value) : "";
  if (!value || !signature || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const session = JSON.parse(Buffer.from(value, "base64url").toString()) as Session;
    return session.exp > Date.now() ? session : null;
  } catch { return null; }
}

type Headers = { authorization?: string; [name: string]: string | string[] | undefined };
type Ctx = { req: { headers: Headers } };

// Limiteur en mémoire (par instance serveur) : freine les créations de comptes et les essais de mot de passe.
// Sur du serverless chaque instance a son compteur : c'est une protection de base, pas un pare-feu.
const hits = new Map<string, number[]>();
function rateLimit(ctx: Ctx, bucket: string, max: number, windowMs: number) {
  if (process.env.LEGACY_RATE_LIMIT_DISABLED === "1") return;
  const forwarded = ctx.req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim() || "inconnu";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= max) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Trop de tentatives, réessayez dans quelques minutes." });
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((time) => now - time < windowMs)) hits.delete(k);
}

/** Clé des données du vendeur (articles, commandes) : la ligne boutique si le compte vient de table_admin_boutique, sinon l'admin. */
const ownerId = (session: Session) => session.shopId ?? session.id;

function requireSession(ctx: Ctx, role: Session["role"]) {
  const session = readSession(ctx.req);
  if (!session || session.role !== role) throw new TRPCError({ code: "UNAUTHORIZED", message: "Session Ikiashop requise" });
  return session;
}

function toTrpcError(error: unknown): never {
  if (error instanceof OrderError) {
    throw new TRPCError({ code: error.code === "ACCOUNT_EXISTS" ? "CONFLICT" : error.code === "NOT_FOUND" ? "NOT_FOUND" : "BAD_REQUEST", message: error.message });
  }
  console.error("[api] erreur", error instanceof Error ? `${error.message}${(error as { sql?: string }).sql ? ` | SQL: ${(error as { sql?: string }).sql}` : ""}` : error);
  throw error;
}

function assertAllowedContent(...texts: Array<string | null | undefined>) {
  const term = findForbiddenTerm(...texts);
  if (term) throw new TRPCError({ code: "BAD_REQUEST", message: `Cet article ne peut pas être publié : le terme « ${term} » est interdit par les règles de la boutique.` });
}

const phoneSchema = z.string().trim().min(6).max(30).regex(/^[+\d][\d\s().-]{5,}$/, "Numéro de téléphone invalide");
const itemsSchema = z.array(z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().positive().max(99),
  sellerId: z.number().int().positive(),
})).min(1).max(50);

const articleSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(150),
  price: z.number().int().min(0).max(10_000_000),
  previousPrice: z.number().int().min(0).max(10_000_000).nullish(),
  stock: z.number().int().min(0).max(100_000),
  categoryId: z.number().int().positive(),
  subcategoryId: z.number().int().min(0).nullish(),
  brand: z.string().trim().max(100).optional(),
  description: z.string().trim().max(255, "Description trop longue (255 caractères maximum)").optional(), // products.productDescription = varchar(255)
  shippingCharge: z.number().int().min(0).max(100_000),
  available: z.boolean(),
  prodtypeId: z.number().int().positive(),
  offer: z.enum(["En vente", "Liquidation"]),
  images: z.array(z.string().max(120).nullish()).max(3).optional(),
});
const createArticleSchema = articleSchema.extend({ code: z.string().trim().min(1, "Code article requis").max(10, "Code article : 10 caractères maximum") });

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

  // Profil de la session courante (client). Sert à restaurer la connexion au démarrage.
  me: publicProcedure.query(async ({ ctx }) => {
    requireLegacyDb();
    const session = readSession(ctx.req);
    if (!session || session.role !== "customer") return null;
    return getCustomer(session.id);
  }),

  customerLogin: publicProcedure.input(z.object({ phone: z.string().trim().min(2).max(255), password: z.string().min(1).max(128) })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    rateLimit(ctx, "login", 20, 15 * 60_000);
    const user = await loginCustomer(input.phone, input.password);
    if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Numéro ou mot de passe incorrect" });
    return { ...user, token: issueToken("customer", Number((user as unknown as { id: number }).id)) };
  }),
  sellerLogin: publicProcedure.input(z.object({ login: z.string().trim().min(3).max(100), password: z.string().min(1).max(128) })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    rateLimit(ctx, "login", 20, 15 * 60_000);
    const seller = await loginSeller(input.login, input.password);
    if (!seller) throw new TRPCError({ code: "UNAUTHORIZED", message: "Identifiant ou mot de passe vendeur incorrect" });
    const found = seller as unknown as { id: number; shopId?: number | null };
    return { ...seller, token: issueToken("seller", Number(found.id), found.shopId ? Number(found.shopId) : null) };
  }),

  // Commande : anonyme (nom + téléphone + adresse => compte créé dans `users`) ou client connecté.
  placeOrder: publicProcedure.input(z.object({
    customerName: z.string().trim().min(2, "Nom requis").max(120),
    phone: phoneSchema,
    address: z.string().trim().min(3, "Adresse requise").max(500),
    paymentMethod: z.literal("livraison"),
    items: itemsSchema,
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const session = readSession(ctx.req);
    if (session?.role !== "customer") rateLimit(ctx, "account", 10, 60 * 60_000);
    try {
      const result = await placeOrder({
        userId: session?.role === "customer" ? session.id : undefined,
        name: input.customerName, phone: input.phone, address: input.address, items: input.items,
      });
      const user = result.user as { id: number } | undefined;
      return {
        code: result.code,
        paymentMethod: result.paymentMethod,
        user: result.user,
        credentials: result.credentials, // non nul uniquement quand le compte vient d'être créé
        token: user ? issueToken("customer", Number(user.id)) : null,
      };
    } catch (error) { return toTrpcError(error); }
  }),

  // Création volontaire d'un compte (écran « Créer un compte »).
  register: publicProcedure.input(z.object({
    name: z.string().trim().min(2, "Nom requis").max(120),
    phone: phoneSchema,
    password: z.string().min(8, "8 caractères minimum").max(128),
    email: z.string().trim().max(255).optional(),
    address: z.string().trim().max(500).optional(),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    rateLimit(ctx, "account", 10, 60 * 60_000);
    try {
      const user = await registerCustomer(input);
      return { role: "customer" as const, ...user, token: issueToken("customer", Number((user as unknown as { id: number }).id)) };
    } catch (error) { return toTrpcError(error); }
  }),

  // CRUD du compte client : lecture (`me`), modification, suppression.
  updateProfile: publicProcedure.input(z.object({
    name: z.string().trim().min(2, "Nom requis").max(120),
    phone: phoneSchema,
    email: z.string().trim().max(255).optional(), // accepte un email ou un simple nom d'utilisateur
    address: z.string().trim().max(500).optional(),
    city: z.string().trim().max(255).optional(),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const session = requireSession(ctx, "customer");
    try { return await updateCustomer(session.id, input); } catch (error) { return toTrpcError(error); }
  }),
  deleteSellerAccount: publicProcedure.input(z.object({ password: z.string().min(1).max(128) })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const session = requireSession(ctx, "seller");
    rateLimit(ctx, "login", 20, 15 * 60_000);
    try {
      if (!(await deleteSellerAccount(session.id, session.shopId, input.password))) throw new TRPCError({ code: "UNAUTHORIZED", message: "Mot de passe incorrect" });
      return { success: true };
    } catch (error) { return toTrpcError(error); }
  }),
  deleteAccount: publicProcedure.input(z.object({ password: z.string().min(1).max(128) })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const session = requireSession(ctx, "customer");
    rateLimit(ctx, "login", 20, 15 * 60_000);
    try {
      if (!(await deleteCustomer(session.id, input.password))) throw new TRPCError({ code: "UNAUTHORIZED", message: "Mot de passe incorrect" });
      return { success: true };
    } catch (error) { return toTrpcError(error); }
  }),
  cancelOrder: publicProcedure.input(z.object({
    code: z.string().trim().min(3).max(255),
    sellerId: z.number().int().positive(),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const session = requireSession(ctx, "customer");
    try { return await cancelCustomerOrder(session.id, input.code, input.sellerId); } catch (error) { return toTrpcError(error); }
  }),

  customerOrders: publicProcedure.query(async ({ ctx }) => {
    requireLegacyDb();
    const session = requireSession(ctx, "customer");
    return listCustomerOrders(session.id);
  }),
  changePassword: publicProcedure.input(z.object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8, "8 caractères minimum").max(128),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const session = requireSession(ctx, "customer");
    const ok = await changeCustomerPassword(session.id, input.currentPassword, input.newPassword);
    if (!ok) throw new TRPCError({ code: "UNAUTHORIZED", message: "Mot de passe actuel incorrect" });
    return { success: true };
  }),

  sellerOrders: publicProcedure.query(async ({ ctx }) => {
    requireLegacyDb();
    const session = requireSession(ctx, "seller");
    return listSellerOrders(ownerId(session));
  }),
  // Mot de passe oublié d'un client du vendeur : nouveau mot de passe affiché une seule fois au vendeur.
  resetCustomerPassword: publicProcedure.input(z.object({ code: z.string().trim().min(3).max(255) })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const session = requireSession(ctx, "seller");
    try { return await resetCustomerPasswordBySeller(ownerId(session), input.code); } catch (error) { return toTrpcError(error); }
  }),
  updateOrderStatus: publicProcedure.input(z.object({
    code: z.string().trim().min(3).max(255),
    status: z.enum(ORDER_STATUSES),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const session = requireSession(ctx, "seller");
    try { return await updateOrderStatus(input.code, ownerId(session), input.status); } catch (error) { return toTrpcError(error); }
  }),
  sellerArticles: publicProcedure.query(async ({ ctx }) => {
    requireLegacyDb();
    return listSellerArticles(ownerId(requireSession(ctx, "seller")));
  }),
  myCategories: publicProcedure.query(async ({ ctx }) => {
    requireLegacyDb();
    try { return await listSellerOwnCategories(ownerId(requireSession(ctx, "seller"))); } catch (error) { return toTrpcError(error); }
  }),
  createCategory: publicProcedure.input(z.object({
    name: z.string().trim().min(2, "Nom de catégorie trop court").max(100),
    subcategories: z.array(z.string().trim().max(100)).max(30).optional(),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    try { return await createSellerCategory(ownerId(requireSession(ctx, "seller")), input); } catch (error) { return toTrpcError(error); }
  }),
  addSubcategories: publicProcedure.input(z.object({
    categoryId: z.number().int().positive(),
    names: z.array(z.string().trim().min(1).max(100)).min(1).max(30),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    try { return await addSellerSubcategories(ownerId(requireSession(ctx, "seller")), input.categoryId, input.names); } catch (error) { return toTrpcError(error); }
  }),
  articleFormOptions: publicProcedure.query(async ({ ctx }) => {
    requireLegacyDb();
    try { return await listArticleFormOptions(ownerId(requireSession(ctx, "seller"))); } catch (error) { return toTrpcError(error); }
  }),
  reportProduct: publicProcedure.input(z.object({
    productId: z.number().int().positive(),
    reason: z.enum(REPORT_REASONS),
    comment: z.string().trim().max(300).optional(),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    rateLimit(ctx, "report", 10, 60 * 60 * 1000);
    const session = readSession(ctx.req);
    try { return await reportProduct({ ...input, customerId: session?.role === "customer" ? session.id : null }); } catch (error) { return toTrpcError(error); }
  }),
  uploadArticleImage: publicProcedure.input(z.object({
    base64: z.string().min(100).max(4_200_000).regex(/^[A-Za-z0-9+/]+={0,2}$/, "Image invalide"),
    mime: z.enum(UPLOAD_MIMES),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    try { return await uploadArticleImage(ownerId(requireSession(ctx, "seller")), input); } catch (error) { return toTrpcError(error); }
  }),
  createArticle: publicProcedure.input(createArticleSchema).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    assertAllowedContent(input.name, input.brand, input.description);
    try { return await createSellerArticle(ownerId(requireSession(ctx, "seller")), input); } catch (error) { return toTrpcError(error); }
  }),
  updateArticle: publicProcedure.input(articleSchema.extend({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    const { id, ...data } = input;
    assertAllowedContent(data.name, data.brand, data.description);
    try { return await updateSellerArticle(ownerId(requireSession(ctx, "seller")), id, data); } catch (error) { return toTrpcError(error); }
  }),
  deleteArticle: publicProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    try { return await deleteSellerArticle(ownerId(requireSession(ctx, "seller")), input.id); } catch (error) { return toTrpcError(error); }
  }),
  sellerProfile: publicProcedure.query(async ({ ctx }) => {
    requireLegacyDb();
    try { const session = requireSession(ctx, "seller"); return await getSellerProfile(session.id, session.shopId); } catch (error) { return toTrpcError(error); }
  }),
  updateSellerProfile: publicProcedure.input(z.object({
    name: z.string().trim().min(2).max(100),
    phone: phoneSchema,
    phone1: z.string().trim().max(30).optional(),
    address: z.string().trim().max(255).optional(),
    detail: z.string().trim().max(500).optional(),
    deliveryFee: z.number().min(0).max(100_000).optional(),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    try { const session = requireSession(ctx, "seller"); return await updateSellerProfile(session.id, input, session.shopId); } catch (error) { return toTrpcError(error); }
  }),
  updateSellerImage: publicProcedure.input(z.object({
    // ~3 Mo d'image en base64 ; l'app réduit l'image à ~800 px avant l'envoi.
    base64: z.string().min(100).max(4_200_000).regex(/^[A-Za-z0-9+/]+={0,2}$/, "Image invalide"),
    mime: z.enum(UPLOAD_MIMES),
  })).mutation(async ({ input, ctx }) => {
    requireLegacyDb();
    try { const session = requireSession(ctx, "seller"); return await updateSellerImage(session.id, input, session.shopId); } catch (error) { return toTrpcError(error); }
  }),
});
