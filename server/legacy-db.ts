import crypto from "node:crypto";
import fs from "node:fs";
import mysql, { type Pool, type PoolConnection, type RowDataPacket } from "mysql2/promise";
import bcrypt from "bcryptjs";
import { cloudinaryUrlFor, isGeneratedImageName, uploadImage, type UploadMime } from "./cloudinary";

type LegacyRow = RowDataPacket & Record<string, unknown>;

let pool: Pool | null = null;

/** Coupe une valeur à la taille de la colonne (MySQL en mode strict refuse « Data too long » et fait échouer toute la mise à jour). */
const fit = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

/** Disponibilité : mêmes valeurs que le formulaire du site (« En Stock » / « En rupture de Stock »). « Indisponible » reste reconnu (anciens articles de l'app). */
export const AVAILABLE = "En Stock";
export const OUT_OF_STOCK = "En rupture de Stock";
export const isUnavailable = (value: unknown) => ["indisponible", "en rupture de stock"].includes(String(value ?? "").trim().toLowerCase());

function env(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

function assetUrl(filename: unknown, baseOverride?: string) {
  if (typeof filename !== "string") return null;
  const clean = filename.replace(/[\r\n]/g, "").trim();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) return clean;
  const base = baseOverride?.trim() || env("LEGACY_ASSET_BASE_URL");
  if (!base) return null;
  const encoded = clean.split("/").map((part) => encodeURIComponent(part)).join("/");
  return `${base.replace(/\/$/, "")}/${encoded}`;
}

function productImageUrl(name: unknown) {
  if (typeof name === "string" && name.trim()) { const cdn = cloudinaryUrlFor(name.trim()); if (cdn) return cdn; }
  return assetUrl(name, env("LEGACY_PRODUCT_ASSET_BASE_URL") || env("LEGACY_ASSET_BASE_URL"));
}

function addAssetUrls<T extends LegacyRow>(row: T) {
  return {
    ...row,
    imageUrl: productImageUrl(row.image1),
    image2Url: productImageUrl(row.image2),
    image3Url: productImageUrl(row.image3),
    logoUrl: (typeof row.image === "string" && cloudinaryUrlFor(row.image.trim())) || assetUrl(row.image, env("LEGACY_STORE_ASSET_BASE_URL")),
  };
}

function getPool(): Pool {
  if (pool) return pool;
  const host = env("DB_HOST_IKIA");
  const user = env("DB_USER_IKIA");
  const database = env("DB_NAME_IKIA");
  const password = process.env.DB_PASSWORD_IKIA ?? "";
  if (!host || !user || !database) {
    throw new Error("Base legacy non configurée : DB_HOST_IKIA, DB_USER_IKIA et DB_NAME_IKIA sont requis");
  }

  const caPath = env("DB_SSL_CA_IKIA");
  // Avec le certificat CA (DB_SSL_CA_IKIA), le serveur est réellement vérifié.
  // Sans CA, la connexion reste chiffrée mais non vérifiée (comportement précédent).
  const ssl = caPath && fs.existsSync(caPath)
    ? { ca: fs.readFileSync(caPath), rejectUnauthorized: true }
    : { rejectUnauthorized: false };

  pool = mysql.createPool({
    host,
    port: Number(env("DB_PORT_IKIA") ?? 3306),
    user,
    password,
    database,
    charset: env("DB_CHARSET_IKIA") ?? "utf8mb4",
    ssl,
    waitForConnections: true,
    connectionLimit: 5,
    maxIdle: 5,
    enableKeepAlive: true,
    connectTimeout: 10_000,
  });
  return pool;
}

export function isLegacyDbConfigured() {
  return Boolean(env("DB_HOST_IKIA") && env("DB_USER_IKIA") && env("DB_NAME_IKIA"));
}

async function query<T extends LegacyRow = LegacyRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await getPool().query<T[]>(sql, params);
  return rows;
}

export async function getLegacyHealth() {
  const rows = await query<{ ok: number } & RowDataPacket>("SELECT 1 AS ok");
  return rows[0]?.ok === 1;
}

export async function listCategories() {
  return query(
    `SELECT c.id, TRIM(c.categoryName) AS name, c.categoryDescription AS description,
            sc.id AS subcategoryId, TRIM(sc.subcategory) AS subcategoryName
       FROM category c
       LEFT JOIN subcategory sc ON sc.categoryid = c.id
      ORDER BY c.categoryName, sc.subcategory`,
  );
}

export async function listSellerCategories(sellerId: number) {
  return query(
    `SELECT c.id, TRIM(c.categoryName) AS name, c.categorySvg,
            sc.id AS subcategoryId, TRIM(sc.subcategory) AS subcategoryName,
            p.id AS productId, TRIM(p.productName) AS productName,
            p.productImage1 AS image1, p.productImage2 AS image2, p.productImage3 AS image3
       FROM category c
       LEFT JOIN subcategory sc ON sc.categoryid = c.id AND sc.adminid = ?
       LEFT JOIN products p ON p.categoryid = c.id AND p.adminid = ? AND p.qty > 0
      WHERE c.adminid = ?
      ORDER BY c.categoryName, sc.subcategory, p.postingDate DESC`,
    [sellerId, sellerId, sellerId],
  );
}

export async function listSellers() {
  // La boutique (table_admin_boutique) est le vendeur, comme sur le site ikiamp : products.adminid / orders.adminId = b.id.
  // La ligne `admin` ne sert qu'en complément (image, présentation) et seulement si elle est la même boutique (même id ET même nom).
  const rows = await query(
    `SELECT b.id, TRIM(b.namestore) AS name,
            TRIM(b.phone) AS phone,
            b.phone1, b.adresse AS address, b.fraislivraison AS deliveryFee,
            b.telegram_chat_id AS telegramChatId,
            COALESCE(NULLIF(TRIM(b.previewbtq), ''), NULLIF(TRIM(a.image), '')) AS image,
            COALESCE(NULLIF(TRIM(b.description), ''), NULLIF(TRIM(a.detail), '')) AS detail
       FROM table_admin_boutique b
       LEFT JOIN admin a ON a.id = b.id AND LOWER(TRIM(a.namestore)) = LOWER(TRIM(b.namestore))
      ORDER BY name`,
  );
  return rows.map(addAssetUrls);
}

const productSelect = `
  SELECT p.id, p.codeProduct AS code, TRIM(p.productName) AS name,
         p.productCompany AS brand, p.qty AS stock, p.productPrice AS price,
         p.productPriceBeforeDiscount AS previousPrice,
         TRIM(p.productDescription) AS description,
         p.productImage1 AS image1, p.productImage2 AS image2, p.productImage3 AS image3,
         p.shippingCharge AS shippingCharge, p.productAvailability AS availability,
         p.adminid AS sellerId, TRIM(COALESCE(b.namestore, a.namestore, p.brand)) AS sellerName,
         TRIM(COALESCE(b.phone, a.phone)) AS sellerPhone,
         p.categoryid AS categoryId, TRIM(c.categoryName) AS categoryName, p.prodtypeId AS prodtypeId, p.produitObject AS offer,
         p.subCategory AS subcategoryId, TRIM(sc.subcategory) AS subcategoryName
    FROM products p
    LEFT JOIN admin a ON a.id = p.adminid
    LEFT JOIN table_admin_boutique b ON b.id = p.adminid
    LEFT JOIN category c ON c.id = p.categoryid
    LEFT JOIN subcategory sc ON sc.id = p.subCategory`;

export async function listSellerCatalog(sellerId: number) {
  const rows = await query(`${productSelect} WHERE p.adminid = ? ORDER BY p.postingDate DESC, p.id DESC`, [sellerId]);
  return rows.map(addAssetUrls);
}

export async function listProducts(filters: { search?: string; categoryId?: number; subcategoryId?: number; sellerId?: number }) {
  const where: string[] = ["p.qty > 0", "p.productAvailability NOT IN ('Indisponible', 'En rupture de Stock')"];
  const params: unknown[] = [];
  if (filters.search) {
    where.push("(p.productName LIKE ? OR p.brand LIKE ? OR a.namestore LIKE ? OR b.namestore LIKE ?)");
    const search = `%${filters.search}%`;
    params.push(search, search, search, search);
  }
  if (filters.categoryId !== undefined) { where.push("p.categoryid = ?"); params.push(filters.categoryId); }
  if (filters.subcategoryId !== undefined) { where.push("p.subCategory = ?"); params.push(filters.subcategoryId); }
  if (filters.sellerId !== undefined) { where.push("p.adminid = ?"); params.push(filters.sellerId); }
  const rows = await query(`${productSelect} WHERE ${where.join(" AND ")} ORDER BY p.postingDate DESC, p.id DESC`, params);
  return rows.map(addAssetUrls);
}

export async function getProduct(id: number) {
  const rows = await query(`${productSelect} WHERE p.id = ? LIMIT 1`, [id]);
  return rows[0] ? addAssetUrls(rows[0]) : null;
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function verifyPassword(password: string, stored: string) {
  if (!stored) return false;
  if (stored.startsWith("$2y$") || stored.startsWith("$2a$") || stored.startsWith("$2b$")) {
    return bcrypt.compare(password, stored.replace(/^\$2y\$/, "$2b$"));
  }
  const hashes = [
    crypto.createHash("md5").update(password).digest("hex"),
    crypto.createHash("sha1").update(password).digest("hex"),
    crypto.createHash("sha256").update(password).digest("hex"),
  ];
  return safeEqual(password, stored) || hashes.some((hash) => safeEqual(hash, stored.toLowerCase()));
}

// Hash compatible avec password_verify() du site PHP ($2y$ = $2b$).
async function hashPassword(password: string) {
  return (await bcrypt.hash(password, 10)).replace(/^\$2[ab]\$/, "$2y$");
}


// --- Téléphones ---------------------------------------------------------------
// Forme canonique : +<indicatif><numéro national>. Hypothèse Maroc par défaut (indicatif 212,
// numéro national de 9 chiffres, écrit 06… en local). Changer avec LEGACY_DEFAULT_COUNTRY_CODE.
const COUNTRY_CODE = (env("LEGACY_DEFAULT_COUNTRY_CODE") ?? "212").replace(/\D/g, "");
const NATIONAL_LENGTH = 9;

export function normalizePhone(value: string) {
  let compact = value.trim().replace(/[^\d+]/g, "");
  if (compact.startsWith("00")) compact = `+${compact.slice(2)}`;
  let international = compact.startsWith("+");
  let digits = compact.replace(/\D/g, "");
  if (!digits) return "";
  if (!international) {
    if (digits.startsWith(COUNTRY_CODE) && digits.length === COUNTRY_CODE.length + NATIONAL_LENGTH) {
      international = true; // 212612345678
    } else if (digits.startsWith("0") && digits.length === NATIONAL_LENGTH + 1) {
      digits = COUNTRY_CODE + digits.slice(1); // 0612345678
      international = true;
    } else if (digits.length === NATIONAL_LENGTH) {
      digits = COUNTRY_CODE + digits; // 612345678
      international = true;
    }
  }
  // +212 0612345678 : le 0 national ne se garde pas après l'indicatif
  if (international && digits.startsWith(`${COUNTRY_CODE}0`)) digits = COUNTRY_CODE + digits.slice(COUNTRY_CODE.length + 1);
  return international ? `+${digits}` : digits;
}

/** Toutes les écritures possibles d'un même numéro, pour retrouver les anciens comptes. */
function phoneVariants(normalized: string) {
  const list = new Set<string>([normalized]);
  if (normalized.startsWith(`+${COUNTRY_CODE}`)) {
    const national = normalized.slice(COUNTRY_CODE.length + 1);
    [`0${national}`, `${COUNTRY_CODE}${national}`, `00${COUNTRY_CODE}${national}`, national].forEach((v) => list.add(v));
  }
  return [...list];
}

/** Condition SQL « cette colonne contient ce numéro », quels que soient espaces, points ou tirets stockés. */
function phoneCondition(column: string, phone: string) {
  const normalized = normalizePhone(phone);
  if (normalized.replace(/\D/g, "").length < 6) return { sql: "0 = 1", params: [] as unknown[] };
  return { sql: `REGEXP_REPLACE(${column}, '[^0-9+]', '') IN (?)`, params: [phoneVariants(normalized)] as unknown[] };
}

const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function generatePassword(length = 8) {
  return Array.from({ length }, () => PASSWORD_ALPHABET[crypto.randomInt(PASSWORD_ALPHABET.length)]).join("");
}

export class OrderError extends Error {
  constructor(public code: "ACCOUNT_EXISTS" | "UNAVAILABLE" | "INVALID" | "NOT_FOUND", message: string) { super(message); }
}

// --- Clients (table users) -------------------------------------------------

const customerColumns = `id, name, email, contactno AS phone, shippingAddress AS address, shippingCity AS city`;

export async function getCustomer(id: number) {
  const rows = await query(`SELECT ${customerColumns} FROM users WHERE id = ? LIMIT 1`, [id]);
  return rows[0] ?? null;
}

export async function loginCustomer(login: string, password: string) {
  const phone = phoneCondition("contactno", login);
  // Plusieurs anciens comptes peuvent partager un numéro ou un nom : on essaie chacun.
  const rows = await query(
    `SELECT ${customerColumns}, password FROM users WHERE ${phone.sql} OR email = ? ORDER BY id LIMIT 10`,
    [...phone.params, login],
  );
  for (const row of rows) {
    if (typeof row.password === "string" && (await verifyPassword(password, row.password))) {
      const { password: _password, ...safeRow } = row;
      return { role: "customer" as const, ...safeRow };
    }
  }
  return null;
}

async function emailTaken(email: string, exceptId?: number) {
  const rows = await query(`SELECT id FROM users WHERE email = ? ${exceptId ? "AND id <> ?" : ""} LIMIT 1`, exceptId ? [email, exceptId] : [email]);
  return rows.length > 0;
}

async function phoneTaken(phone: string, exceptId?: number) {
  const cond = phoneCondition("contactno", phone);
  const rows = await query(`SELECT id FROM users WHERE (${cond.sql}) ${exceptId ? "AND id <> ?" : ""} LIMIT 1`, exceptId ? [...cond.params, exceptId] : cond.params);
  return rows.length > 0;
}

export async function changeCustomerPassword(userId: number, currentPassword: string, newPassword: string) {
  const rows = await query(`SELECT password FROM users WHERE id = ? LIMIT 1`, [userId]);
  const stored = rows[0]?.password;
  if (typeof stored !== "string" || !(await verifyPassword(currentPassword, stored))) return false;
  await getPool().query(`UPDATE users SET password = ?, updationDate = NOW() WHERE id = ?`, [await hashPassword(newPassword), userId]);
  return true;
}

/** Création volontaire d'un compte (écran « Créer un compte »). */
export async function registerCustomer(input: { name: string; phone: string; password: string; address?: string; email?: string }) {
  const phone = normalizePhone(input.phone);
  if (await phoneTaken(phone)) throw new OrderError("ACCOUNT_EXISTS", "Un compte existe déjà avec ce numéro. Connectez-vous.");
  const connection = await getPool().getConnection();
  try {
    const email = input.email?.trim() ? input.email.trim().slice(0, 255) : await uniqueEmailFor(connection, input.name, phone);
    if (input.email?.trim() && (await emailTaken(email))) throw new OrderError("ACCOUNT_EXISTS", "Cet identifiant (email ou nom) est déjà utilisé.");
    const [created] = await connection.query<mysql.ResultSetHeader>(
      `INSERT INTO users (name, email, contactno, password, shippingAddress, updationDate) VALUES (?, ?, ?, ?, ?, NOW())`,
      [input.name, email, phone, await hashPassword(input.password), input.address ?? null],
    );
    return getCustomer(created.insertId);
  } finally {
    connection.release();
  }
}

/** Modification du profil : nom, téléphone, email (ou nom d'utilisateur), adresse, ville. */
export async function updateCustomer(userId: number, data: { name: string; phone: string; email?: string; address?: string; city?: string }) {
  if (!(await getCustomer(userId))) throw new OrderError("INVALID", "Compte client introuvable");
  const phone = normalizePhone(data.phone);
  if (await phoneTaken(phone, userId)) throw new OrderError("ACCOUNT_EXISTS", "Ce numéro est déjà utilisé par un autre compte.");
  const email = data.email?.trim() ? data.email.trim().slice(0, 255) : null;
  if (email && (await emailTaken(email, userId))) throw new OrderError("ACCOUNT_EXISTS", "Cet identifiant (email ou nom) est déjà utilisé.");
  await getPool().query(
    `UPDATE users SET name = ?, email = COALESCE(?, email), contactno = ?, shippingAddress = ?, shippingCity = ?, updationDate = NOW() WHERE id = ?`,
    [fit(data.name, 255), email, fit(phone, 200), data.address ? data.address.trim() : null, data.city ? fit(data.city, 255) : null, userId],
  );
  return getCustomer(userId);
}

/** Suppression du compte : mot de passe requis, refusée tant qu'une commande est en cours. */
export async function deleteCustomer(userId: number, password: string) {
  const rows = await query(`SELECT password FROM users WHERE id = ? LIMIT 1`, [userId]);
  const stored = rows[0]?.password;
  if (typeof stored !== "string" || !(await verifyPassword(password, stored))) return false;
  const active = await query(
    `SELECT COUNT(*) AS c FROM orders WHERE userId = ? AND (orderStatus IS NULL OR orderStatus NOT IN ('livrée', 'annulée'))`,
    [userId],
  );
  if (Number(active[0]?.c) > 0) throw new OrderError("INVALID", "Vous avez des commandes en cours : annulez-les ou attendez leur livraison avant de supprimer votre compte.");
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(`DELETE FROM wishlist WHERE userId = ?`, [userId]);
    await connection.query(`DELETE FROM users WHERE id = ?`, [userId]);
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Suppression du compte vendeur (exigée par Apple, guideline 5.1.1(v)) : mot de passe requis, refusée tant qu'une commande est en cours.
 * - Aucune commande passée : tout est supprimé (compte, articles, catégories).
 * - Des commandes existent : elles restent dans l'historique des clients, mais le compte est anonymisé
 *   (nom, téléphone, adresse, photo effacés ; connexion impossible) et les articles sont retirés du catalogue.
 */
export async function deleteSellerAccount(sessionId: number, shopId: number | null | undefined, password: string) {
  const ownerId = shopId ?? sessionId;
  const table = shopId ? "table_admin_boutique" : "admin";
  const account = (await query(`SELECT password FROM ${table} WHERE id = ? LIMIT 1`, [ownerId]))[0];
  if (typeof account?.password !== "string" || !(await verifyPassword(password, account.password))) return false;
  const statuses = await query("SELECT orderStatus FROM orders WHERE adminId = ? GROUP BY orderStatus", [ownerId]);
  if (statuses.some((row) => !["livrée", "annulée"].includes(normalizeStatus(row.orderStatus)))) {
    throw new OrderError("INVALID", "Vous avez des commandes en cours : terminez-les ou annulez-les avant de supprimer votre compte.");
  }
  const hasOrders = statuses.length > 0;
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    if (!hasOrders) {
      await connection.query("DELETE FROM subcategory WHERE adminid = ?", [ownerId]);
      await connection.query("DELETE FROM category WHERE adminid = ?", [ownerId]);
      await connection.query("DELETE FROM products WHERE adminid = ?", [ownerId]);
      await connection.query(`DELETE FROM ${table} WHERE id = ?`, [ownerId]);
    } else {
      await connection.query("UPDATE products SET productAvailability = 'En rupture de Stock', qty = 0, updationDate = NOW() WHERE adminid = ?", [ownerId]);
      if (shopId) {
        await connection.query(
          "UPDATE table_admin_boutique SET username = CONCAT('supprime-', id), password = '', namestore = 'Compte supprimé', description = '', adresse = '', phone = '', phone1 = NULL, previewbtq = NULL, telegram_chat_id = NULL, updationDate = NOW() WHERE id = ?",
          [ownerId],
        );
      } else {
        await connection.query("UPDATE admin SET username = CONCAT('supprime-', id), password = '', namestore = 'Compte supprimé', phone = '', detail = '' WHERE id = ?", [ownerId]);
      }
    }
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Mot de passe oublié : le vendeur chez qui le client a commandé génère un nouveau mot de passe
 * (affiché une fois au vendeur, qui le transmet au client). Réservé aux clients de ce vendeur.
 */
export async function resetCustomerPasswordBySeller(sellerId: number, code: string) {
  const rows = await query(
    `SELECT u.id, u.name, u.contactno AS phone FROM orders o JOIN users u ON u.id = o.userId WHERE o.codeOrdre = ? AND o.adminId = ? LIMIT 1`,
    [code, sellerId],
  );
  const user = rows[0];
  if (!user) throw new OrderError("INVALID", "Commande ou client introuvable (compte peut-être supprimé).");
  const password = generatePassword();
  await getPool().query(`UPDATE users SET password = ?, updationDate = NOW() WHERE id = ?`, [await hashPassword(password), user.id]);
  return { customerName: String(user.name), login: String(user.phone), password };
}

// --- Vendeurs (table admin ; repli sur table_admin_boutique via idadmin) -----

export async function loginSeller(login: string, password: string) {
  const phone = phoneCondition("phone", login);
  const admins = await query(
    `SELECT id, username, namestore AS name, phone, detail, image, password FROM admin WHERE username = ? OR ${phone.sql} ORDER BY id LIMIT 10`,
    [login, ...phone.params],
  );
  const boutiqueFilter = phoneCondition("phone", login);
  const boutiqueFilter1 = phoneCondition("phone1", login);
  const boutiques = await query(
    `SELECT id, id AS shopId, idadmin AS adminId, username, namestore AS name, phone, description AS detail, password
       FROM table_admin_boutique WHERE username = ? OR ${boutiqueFilter.sql} OR ${boutiqueFilter1.sql} ORDER BY id LIMIT 10`,
    [login, ...boutiqueFilter.params, ...boutiqueFilter1.params],
  );
  // On essaie chaque compte trouvé : un mot de passe faux dans `admin` ne bloque plus le repli boutique.
  for (const row of [...admins, ...boutiques]) {
    if (typeof row.password === "string" && (await verifyPassword(password, row.password))) {
      const { password: _password, ...safeRow } = row;
      return { role: "seller" as const, ...safeRow };
    }
  }
  return null;
}

// --- Commandes --------------------------------------------------------------

export type CreateOrderItem = { productId: number; quantity: number; sellerId: number };

async function uniqueEmailFor(connection: PoolConnection, name: string, phone: string) {
  const candidates = [name, `${name} ${phone.slice(-4)}`];
  for (let i = 2; i < 50; i++) candidates.push(`${name} ${phone.slice(-4)}-${i}`);
  for (const candidate of candidates) {
    const [rows] = await connection.query<LegacyRow[]>(`SELECT id FROM users WHERE email = ? LIMIT 1`, [candidate.slice(0, 255)]);
    if (!rows.length) return candidate.slice(0, 255);
  }
  return `${phone}@guest.ikiashop.invalid`;
}

/**
 * Colonne facultative `orders.unitPrice` (voir verification/migration_prix_commande.sql) : si elle existe,
 * le prix est figé à la commande ; sinon on relit le prix courant du produit.
 */
let priceColumnCheck: Promise<boolean> | null = null;
function hasPriceColumn() {
  priceColumnCheck ??= query(
    `SELECT COUNT(*) AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'unitPrice'`,
  ).then((rows) => Number(rows[0]?.c) > 0).catch(() => { priceColumnCheck = null; return false; });
  return priceColumnCheck;
}

export const ORDER_STATUSES = ["en attente", "confirmée", "en préparation", "prête", "livrée", "annulée"] as const;
export type OrderStatusName = (typeof ORDER_STATUSES)[number];

/** Anciennes valeurs (site PHP : « Delivered », « in Process », NULL…) ramenées aux statuts de l'app, sans accents ni casse. */
export function normalizeStatus(raw: unknown): OrderStatusName {
  const key = String(raw ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const known: Record<string, OrderStatusName> = {
    "": "en attente", "en attente": "en attente", pending: "en attente", "not processed yet": "en attente",
    confirmee: "confirmée", confirmed: "confirmée", "packed": "confirmée",
    "en preparation": "en préparation", "in process": "en préparation", processing: "en préparation", preparing: "en préparation",
    prete: "prête", ready: "prête", "out for delivery": "prête", dispatched: "prête",
    livree: "livrée", livre: "livrée", delivered: "livrée",
    annulee: "annulée", annule: "annulée", cancelled: "annulée", canceled: "annulée",
  };
  return known[key] ?? "en attente";
}

/** Passages autorisés (vérifiés ici, côté serveur — l'application ne fait que proposer les boutons). */
export const NEXT_STATUSES: Record<OrderStatusName, OrderStatusName[]> = {
  "en attente": ["confirmée", "annulée"],
  "confirmée": ["en préparation", "annulée"],
  "en préparation": ["prête", "annulée"],
  "prête": ["livrée", "annulée"],
  "livrée": [],
  "annulée": [],
};

async function newOrderCode(connection: PoolConnection) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = `CMD-${new Date().getFullYear()}-${crypto.randomInt(100000, 1000000)}`;
    const [rows] = await connection.query<LegacyRow[]>(`SELECT id FROM orders WHERE codeOrdre = ? LIMIT 1`, [code]);
    if (!rows.length) return code;
  }
  throw new OrderError("INVALID", "Impossible de générer un code de commande, réessayez.");
}

/**
 * Passe une commande. Sans `userId` (client anonyme), crée le compte dans `users`
 * à partir du nom + téléphone, avec un mot de passe généré (renvoyé une seule fois).
 */
export async function placeOrder(input: { userId?: number; name: string; phone: string; address: string; items: CreateOrderItem[] }) {
  if (!input.items.length) throw new OrderError("INVALID", "Le panier est vide");
  const phone = normalizePhone(input.phone);

  // Un même produit ajouté deux fois = une seule ligne ; tri par id pour verrouiller toujours dans le même ordre (pas d'interblocage).
  const merged = new Map<number, CreateOrderItem>();
  for (const item of input.items) {
    const known = merged.get(item.productId);
    if (known && known.sellerId !== item.sellerId) throw new OrderError("INVALID", "Panier incohérent");
    merged.set(item.productId, known ? { ...known, quantity: known.quantity + item.quantity } : { ...item });
  }
  const items = [...merged.values()].sort((a, b) => a.productId - b.productId);

  const withPrice = await hasPriceColumn();
  const connection = await getPool().getConnection();
  let credentials: { login: string; password: string; email: string } | null = null;
  try {
    await connection.beginTransaction();
    const code = await newOrderCode(connection);

    let userId = input.userId;
    let userRow: LegacyRow | undefined;
    if (userId) {
      const [rows] = await connection.query<LegacyRow[]>(`SELECT ${customerColumns} FROM users WHERE id = ? LIMIT 1`, [userId]);
      userRow = rows[0];
      if (!userRow) throw new OrderError("INVALID", "Compte client introuvable");
    } else {
      const cond = phoneCondition("contactno", phone);
      const [existing] = await connection.query<LegacyRow[]>(`SELECT id FROM users WHERE ${cond.sql} LIMIT 1`, cond.params);
      if (existing.length) {
        throw new OrderError("ACCOUNT_EXISTS", "Un compte existe déjà avec ce numéro. Connectez-vous pour commander (mot de passe oublié : demandez-en un nouveau au vendeur).");
      }
      const password = generatePassword();
      const email = await uniqueEmailFor(connection, input.name, phone);
      const [created] = await connection.query<mysql.ResultSetHeader>(
        `INSERT INTO users (name, email, contactno, password, shippingAddress, updationDate) VALUES (?, ?, ?, ?, ?, NOW())`,
        [input.name, email, phone, await hashPassword(password), input.address],
      );
      userId = created.insertId;
      credentials = { login: phone, password, email };
      const [rows] = await connection.query<LegacyRow[]>(`SELECT ${customerColumns} FROM users WHERE id = ? LIMIT 1`, [userId]);
      userRow = rows[0];
    }

    for (const item of items) {
      // Verrou sur la ligne produit : le stock lu est celui qu'on décrémente.
      const [products] = await connection.query<LegacyRow[]>(
        `SELECT id, adminid, qty, productPrice, productAvailability FROM products WHERE id = ? FOR UPDATE`,
        [item.productId],
      );
      const product = products[0];
      if (!product || Number(product.adminid) !== item.sellerId || isUnavailable(product.productAvailability) || Number(product.qty) < item.quantity) {
        throw new OrderError("UNAVAILABLE", `Article indisponible ou stock insuffisant (n° ${item.productId})`);
      }
      const [stock] = await connection.query<mysql.ResultSetHeader>(`UPDATE products SET qty = qty - ? WHERE id = ? AND qty >= ?`, [item.quantity, item.productId, item.quantity]);
      if (stock.affectedRows !== 1) throw new OrderError("UNAVAILABLE", `Article indisponible ou stock insuffisant (n° ${item.productId})`);

      const [result] = withPrice
        ? await connection.query<mysql.ResultSetHeader>(
            `INSERT INTO orders (userId, adminId, productId, quantity, codeOrdre, paymentMethod, orderStatus, unitPrice) VALUES (?, ?, ?, ?, ?, 'livraison', 'en attente', ?)`,
            [userId, item.sellerId, String(item.productId), item.quantity, code, Number(product.productPrice)],
          )
        : await connection.query<mysql.ResultSetHeader>(
            `INSERT INTO orders (userId, adminId, productId, quantity, codeOrdre, paymentMethod, orderStatus) VALUES (?, ?, ?, ?, ?, 'livraison', 'en attente')`,
            [userId, item.sellerId, String(item.productId), item.quantity, code],
          );
      await connection.query(`INSERT INTO ordertrackhistory (orderId, status, remark) VALUES (?, 'en attente', ?)`, [result.insertId, "Commande passée depuis Ikiashop"]);
    }
    await connection.commit();
    return { code, paymentMethod: "livraison" as const, user: userRow, credentials };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

type OrderRow = LegacyRow & { id: number; code: string; adminId: number; orderDate: Date | string; orderStatus: string };

async function historyFor(ids: number[]) {
  if (!ids.length) return new Map<number, { status: string; remark: string; date: unknown }[]>();
  const rows = await query(`SELECT orderId, status, remark, postingDate FROM ordertrackhistory WHERE orderId IN (?) ORDER BY postingDate ASC, id ASC`, [ids]);
  const map = new Map<number, { status: string; remark: string; date: unknown }[]>();
  for (const row of rows) {
    const list = map.get(Number(row.orderId)) ?? [];
    list.push({ status: String(row.status), remark: String(row.remark ?? ""), date: row.postingDate });
    map.set(Number(row.orderId), list);
  }
  return map;
}

async function groupOrders(rows: OrderRow[], keyOf: (row: OrderRow) => string) {
  const history = await historyFor(rows.map((row) => Number(row.id)));
  const groups = new Map<string, Record<string, unknown> & { lines: unknown[]; subtotal: number; shippingFee: number; ids: number[] }>();
  for (const row of rows) {
    const key = keyOf(row);
    let group = groups.get(key);
    if (!group) {
      group = {
        code: row.code, sellerId: row.adminId, sellerName: row.sellerName ?? null, status: normalizeStatus(row.orderStatus),
        orderDate: row.orderDate, paymentMethod: row.paymentMethod ?? "livraison",
        customerId: row.userId ?? null, customerName: row.customerName ?? null, customerPhone: row.customerPhone ?? null,
        customerAddress: row.customerAddress ?? null, lines: [], subtotal: 0, shippingFee: Number(row.shippingFee ?? 0), ids: [],
      };
      groups.set(key, group);
    }
    const unitPrice = Number(row.unitPrice ?? 0);
    group.lines.push({ id: row.id, productName: row.productName ?? "Article", quantity: Number(row.quantity), unitPrice });
    group.subtotal += unitPrice * Number(row.quantity);
    group.ids.push(Number(row.id));
  }
  return [...groups.values()].map(({ ids, ...group }) => ({ ...group, total: group.subtotal + group.shippingFee, history: history.get(ids[0]) ?? [] }));
}

async function orderSelect() {
  const price = (await hasPriceColumn()) ? "COALESCE(o.unitPrice, p.productPrice)" : "p.productPrice";
  return `
  SELECT o.id, o.codeOrdre AS code, o.adminId, o.userId, o.orderDate, o.paymentMethod, o.orderStatus, o.quantity,
         p.productName AS productName, ${price} AS unitPrice,
         COALESCE((SELECT b.fraislivraison FROM table_admin_boutique b WHERE b.id = o.adminId), (SELECT b.fraislivraison FROM table_admin_boutique b WHERE b.idadmin = o.adminId ORDER BY b.id LIMIT 1), 0) AS shippingFee,
         COALESCE(a.namestore, '') AS sellerName,
         u.name AS customerName, u.contactno AS customerPhone, u.shippingAddress AS customerAddress
    FROM orders o
    LEFT JOIN products p ON p.id = CAST(o.productId AS UNSIGNED)
    LEFT JOIN admin a ON a.id = o.adminId
    LEFT JOIN users u ON u.id = o.userId`;
}

/** Commandes d'un client, une entrée par (code de commande, vendeur). */
export async function listCustomerOrders(userId: number) {
  const rows = await query<OrderRow>(`${await orderSelect()} WHERE o.userId = ? ORDER BY o.orderDate DESC, o.id DESC`, [userId]);
  return groupOrders(rows, (row) => `${row.code}|${row.adminId}`);
}

/** Commandes reçues par un vendeur (admin.id = orders.adminId), groupées par code. */
export async function listSellerOrders(sellerId: number) {
  const rows = await query<OrderRow>(`${await orderSelect()} WHERE o.adminId = ? ORDER BY o.orderDate DESC, o.id DESC`, [sellerId]);
  return groupOrders(rows, (row) => row.code);
}

/**
 * Change le statut des lignes d'une commande (une seule transaction) :
 *  - transitions contrôlées (NEXT_STATUSES), historique écrit dans ordertrackhistory ;
 *  - annulation : le stock est remis.
 * Vendeur : `sellerId` obligatoire. Client : `userId` + `sellerId` de la commande, annulation seulement tant que « en attente ».
 */
async function changeOrderStatus(opts: { code: string; sellerId: number; status: OrderStatusName; remark: string; userId?: number }) {
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [lines] = await connection.query<LegacyRow[]>(
      `SELECT id, productId, quantity, orderStatus FROM orders WHERE codeOrdre = ? AND adminId = ? ${opts.userId ? "AND userId = ?" : ""} ORDER BY id FOR UPDATE`,
      opts.userId ? [opts.code, opts.sellerId, opts.userId] : [opts.code, opts.sellerId],
    );
    if (!lines.length) throw new OrderError("INVALID", "Commande introuvable");
    for (const line of lines) {
      const current = normalizeStatus(line.orderStatus);
      if (opts.userId && current !== "en attente") throw new OrderError("INVALID", "Cette commande est déjà prise en charge : contactez le vendeur pour l'annuler.");
      if (!NEXT_STATUSES[current]?.includes(opts.status)) throw new OrderError("INVALID", `Passage de « ${current} » à « ${opts.status} » impossible`);
    }
    if (opts.status === "annulée") {
      for (const line of lines) {
        await connection.query(`UPDATE products SET qty = qty + ? WHERE id = CAST(? AS UNSIGNED)`, [Number(line.quantity), String(line.productId)]);
      }
    }
    await connection.query(`UPDATE orders SET orderStatus = ? WHERE id IN (?)`, [opts.status, lines.map((line) => Number(line.id))]);
    for (const line of lines) {
      await connection.query(`INSERT INTO ordertrackhistory (orderId, status, remark) VALUES (?, ?, ?)`, [line.id, opts.status, opts.remark]);
    }
    await connection.commit();
    return { success: true, status: opts.status };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export function updateOrderStatus(code: string, sellerId: number, status: OrderStatusName) {
  return changeOrderStatus({ code, sellerId, status, remark: "Mise à jour par le vendeur" });
}

export function cancelCustomerOrder(userId: number, code: string, sellerId: number) {
  return changeOrderStatus({ code, sellerId, userId, status: "annulée", remark: "Annulée par le client" });
}


// --- Articles du vendeur (CRUD) ---------------------------------------------

export type ArticleInput = {
  name: string; price: number; previousPrice?: number | null; stock: number;
  categoryId: number; subcategoryId?: number | null; brand?: string; description?: string;
  shippingCharge: number; available: boolean;
  prodtypeId: number; offer: "En vente" | "Liquidation";
  code?: string;
  /** Noms de fichiers déjà envoyés sur Cloudinary (uploadArticleImage), dans l'ordre image 1, 2, 3. */
  images?: (string | null | undefined)[];
};

/** Tous les articles du vendeur, y compris ceux en rupture ou masqués (contrairement au catalogue public). */
export function listSellerArticles(sellerId: number) {
  return listSellerCatalog(sellerId);
}

async function ownedProduct(sellerId: number, id: number) {
  const rows = await query("SELECT id FROM products WHERE id = ? AND adminid = ? LIMIT 1", [id, sellerId]);
  if (!rows[0]) throw new OrderError("NOT_FOUND", "Article introuvable dans votre boutique");
}

/** Listes du formulaire d'article : types de produit + catégories/sous-catégories du vendeur (le compte n° 1 voit tout, comme sur le site). */
export async function listArticleFormOptions(ownerId: number) {
  const types = await query("SELECT id, TRIM(ProductTypeName) AS name FROM ProductType ORDER BY id");
  const sql = (where: string) => `SELECT c.id, TRIM(c.categoryName) AS name, sc.id AS subcategoryId, TRIM(sc.subcategory) AS subcategoryName
       FROM category c LEFT JOIN subcategory sc ON sc.categoryid = c.id ${where} ORDER BY c.categoryName, sc.subcategory`;
  let categories = ownerId === 1 ? [] : await query(sql("WHERE c.adminid = ?"), [ownerId]);
  // Aucune catégorie rattachée à cette boutique (category.adminid) : on propose toutes les catégories, comme avant, plutôt qu'une liste vide.
  if (ownerId === 1 || !categories.length) categories = await query(sql(""));
  return { types, categories };
}

/** Envoie UNE photo d'article vers Cloudinary et renvoie son nom de fichier (à passer ensuite à createArticle / updateArticle). */
export async function uploadArticleImage(sellerId: number, input: { base64: string; mime: UploadMime }) {
  try {
    const uploaded = await uploadImage({ base64: input.base64, mime: input.mime, prefix: `produit-${sellerId}` });
    return { filename: uploaded.filename };
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "IMAGE_SIZE") throw new OrderError("INVALID", "Image trop lourde (3 Mo maximum).");
    if (code === "IMAGE_TYPE") throw new OrderError("INVALID", "Format d’image invalide (JPG, PNG ou WebP).");
    if (code === "IMAGE_MODERATED") throw new OrderError("INVALID", "Cette image a été refusée par le filtre de contenu. Choisissez-en une autre.");
    if (code === "CLOUDINARY_NOT_CONFIGURED") throw new OrderError("INVALID", "Envoi d’images non configuré sur le serveur.");
    throw new OrderError("INVALID", "Échec de l’envoi de l’image, réessayez.");
  }
}

function checkedImages(images: ArticleInput["images"], required: boolean) {
  const list = [0, 1, 2].map((i) => images?.[i] ?? null);
  if (list.some((name) => name && !isGeneratedImageName(name))) throw new OrderError("INVALID", "Nom de photo invalide, renvoyez la photo.");
  if (required && list.some((name) => !name)) throw new OrderError("INVALID", "Les 3 photos sont obligatoires.");
  return list as (string | null)[];
}

async function checkedProductType(id: number) {
  const rows = await query("SELECT id FROM ProductType WHERE id = ? LIMIT 1", [id]);
  if (!rows[0]) throw new OrderError("INVALID", "Type de produit inconnu.");
}

export async function createSellerArticle(sellerId: number, input: ArticleInput) {
  // brand = nom de la boutique, productCompany = marque saisie (comme insert-product.php).
  const seller = (await query(
    "SELECT COALESCE((SELECT TRIM(namestore) FROM table_admin_boutique WHERE id = ?), (SELECT TRIM(namestore) FROM admin WHERE id = ?)) AS name",
    [sellerId, sellerId],
  ))[0];
  if (!seller || !seller.name) throw new OrderError("NOT_FOUND", "Vendeur introuvable");
  const code = fit(input.code, 10); // products.codeProduct = varchar(10)
  if (!code) throw new OrderError("INVALID", "Indiquez le code article.");
  await checkedProductType(input.prodtypeId);
  const [img1, img2, img3] = checkedImages(input.images, true);
  const [result] = await getPool().query<mysql.ResultSetHeader>(
    `INSERT INTO products (adminid, codeProduct, categoryid, subCategory, brand, productCompany, qty, productName, productPrice,
                           productPriceBeforeDiscount, productDescription, productImage1, productImage2, productImage3,
                           shippingCharge, productAvailability, produitObject, prodtypeId, postingDate, updationDate)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    [sellerId, code, input.categoryId, input.subcategoryId ?? 0, fit(seller.name, 255), fit(input.brand, 255), input.stock, fit(input.name, 255), input.price,
     input.previousPrice && input.previousPrice > input.price ? input.previousPrice : input.price, fit(input.description, 255),
     img1, img2, img3, input.shippingCharge, input.available ? AVAILABLE : OUT_OF_STOCK, input.offer, input.prodtypeId],
  );
  return { id: Number(result.insertId), code };
}

export async function updateSellerArticle(sellerId: number, id: number, input: ArticleInput) {
  await ownedProduct(sellerId, id);
  await checkedProductType(input.prodtypeId);
  const images = checkedImages(input.images, false);
  const imageSql = images.map((name, i) => (name ? `, productImage${i + 1} = ?` : "")).join("");
  await getPool().query(
    `UPDATE products SET productName = ?, productPrice = ?, productPriceBeforeDiscount = ?, qty = ?, categoryid = ?, subCategory = ?,
            productCompany = ?, productDescription = ?, shippingCharge = ?, productAvailability = ?, produitObject = ?, prodtypeId = ?,
            updationDate = NOW()${imageSql} WHERE id = ? AND adminid = ?`,
    [fit(input.name, 255), input.price, input.previousPrice && input.previousPrice > input.price ? input.previousPrice : input.price, input.stock,
     input.categoryId, input.subcategoryId ?? 0, fit(input.brand, 255), fit(input.description, 255), input.shippingCharge,
     input.available ? AVAILABLE : OUT_OF_STOCK, input.offer, input.prodtypeId, ...images.filter(Boolean), id, sellerId],
  );
  return { id };
}

/** Supprime l'article ; s'il figure dans des commandes, il est seulement masqué pour garder l'historique. */
export async function deleteSellerArticle(sellerId: number, id: number) {
  await ownedProduct(sellerId, id);
  const used = Number((await query("SELECT COUNT(*) AS c FROM orders WHERE CAST(productId AS UNSIGNED) = ?", [id]))[0]?.c ?? 0);
  if (used > 0) {
    await getPool().query("UPDATE products SET productAvailability = 'En rupture de Stock' WHERE id = ? AND adminid = ?", [id, sellerId]);
    return { deleted: false, archived: true };
  }
  await getPool().query("DELETE FROM products WHERE id = ? AND adminid = ?", [id, sellerId]);
  return { deleted: true, archived: false };
}

// --- Catégories et sous-catégories du vendeur ---------------------------------

const cleanName = (value: string) => value.replace(/\s+/g, " ").trim();
/** Noms nettoyés, sans vide ni doublon (casse ignorée), 255 caractères max (colonnes varchar(255)). */
const cleanNames = (values: string[] | undefined) => {
  const seen = new Set<string>(); const out: string[] = [];
  for (const raw of values ?? []) {
    const name = cleanName(raw).slice(0, 255);
    if (name && !seen.has(name.toLowerCase())) { seen.add(name.toLowerCase()); out.push(name); }
  }
  return out;
};
/** Les tables category / subcategory sont en latin1 : les caractères hors latin (arabe, emoji…) font échouer l'écriture (erreur 1366). */
const latin1Friendly = (error: unknown): never => {
  if ((error as { errno?: number })?.errno === 1366) throw new OrderError("INVALID", "Caractères non pris en charge : utilisez des lettres latines (accents acceptés).");
  throw error;
};

/** Catégories du vendeur avec leurs sous-catégories (le compte n° 1 voit tout, comme sur le site). */
export function listSellerOwnCategories(ownerId: number) {
  return query(
    `SELECT c.id, TRIM(c.categoryName) AS name, sc.id AS subcategoryId, TRIM(sc.subcategory) AS subcategoryName
       FROM category c LEFT JOIN subcategory sc ON sc.categoryid = c.id
      ${ownerId === 1 ? "" : "WHERE c.adminid = ?"}
      ORDER BY c.categoryName, sc.subcategory`,
    ownerId === 1 ? [] : [ownerId],
  );
}

/** Crée une catégorie, avec ses sous-catégories si on en donne (une seule transaction : tout ou rien). */
export async function createSellerCategory(ownerId: number, input: { name: string; subcategories?: string[] }) {
  const name = cleanName(input.name).slice(0, 255);
  if (name.length < 2) throw new OrderError("INVALID", "Indiquez le nom de la catégorie.");
  const subs = cleanNames(input.subcategories);
  const duplicate = await query("SELECT id FROM category WHERE adminid = ? AND LOWER(TRIM(categoryName)) = LOWER(?) LIMIT 1", [ownerId, name]);
  if (duplicate[0]) throw new OrderError("INVALID", `La catégorie « ${name} » existe déjà : ajoutez-lui des sous-catégories plus bas.`);
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [created] = await connection.query<mysql.ResultSetHeader>(
      "INSERT INTO category (categoryName, categoryDescription, updationDate, adminid) VALUES (?, '', NOW(), ?)", [name, ownerId],
    );
    const id = Number(created.insertId);
    for (const sub of subs) {
      await connection.query("INSERT INTO subcategory (adminid, categoryid, subcategory, updationDate) VALUES (?, ?, ?, NOW())", [ownerId, id, sub]);
    }
    await connection.commit();
    return { id, subcategories: subs.length };
  } catch (error) {
    await connection.rollback();
    return latin1Friendly(error);
  } finally {
    connection.release();
  }
}

/** Ajoute des sous-catégories à une catégorie existante du vendeur (celles qui existent déjà sont ignorées). */
export async function addSellerSubcategories(ownerId: number, categoryId: number, names: string[]) {
  const category = (await query(`SELECT id, adminid FROM category WHERE id = ? ${ownerId === 1 ? "" : "AND adminid = ?"} LIMIT 1`, ownerId === 1 ? [categoryId] : [categoryId, ownerId]))[0];
  if (!category) throw new OrderError("NOT_FOUND", "Catégorie introuvable dans votre boutique.");
  const existing = new Set((await query("SELECT subcategory FROM subcategory WHERE categoryid = ?", [categoryId])).map((row) => cleanName(String(row.subcategory ?? "")).toLowerCase()));
  const fresh = cleanNames(names).filter((name) => !existing.has(name.toLowerCase()));
  if (!fresh.length) throw new OrderError("INVALID", "Cette sous-catégorie existe déjà dans cette catégorie.");
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    for (const sub of fresh) {
      await connection.query("INSERT INTO subcategory (adminid, categoryid, subcategory, updationDate) VALUES (?, ?, ?, NOW())", [Number(category.adminid), categoryId, sub]);
    }
    await connection.commit();
    return { categoryId, added: fresh.length };
  } catch (error) {
    await connection.rollback();
    return latin1Friendly(error);
  } finally {
    connection.release();
  }
}

// --- Profil vendeur (lecture / modification) ----------------------------------

export type SellerProfileInput = { name: string; phone: string; phone1?: string; address?: string; detail?: string; deliveryFee?: number };

const sellerProfileSql = `SELECT a.id, a.username, TRIM(COALESCE(b.namestore, a.namestore)) AS name, TRIM(COALESCE(b.phone, a.phone)) AS phone,
        b.phone1, b.adresse AS address, b.fraislivraison AS deliveryFee, a.detail,
        COALESCE(NULLIF(TRIM(b.previewbtq), ''), NULLIF(TRIM(a.image), '')) AS image
   FROM admin a LEFT JOIN table_admin_boutique b ON b.id = a.id WHERE a.id = ? LIMIT 1`;

// Compte connecté via une ligne de table_admin_boutique : on lit CETTE ligne (b.id = shopId), pas celle dont le numéro
// coïncide par hasard avec l'id admin. Les articles et commandes restent rattachés à l'admin (idadmin).
const shopProfileSql = `SELECT b.id AS id, b.id AS shopId, b.username, TRIM(b.namestore) AS name, TRIM(b.phone) AS phone,
        b.phone1, b.adresse AS address, b.fraislivraison AS deliveryFee, b.description AS detail,
        COALESCE(NULLIF(TRIM(b.previewbtq), ''), NULLIF(TRIM(a.image), '')) AS image
   FROM table_admin_boutique b LEFT JOIN admin a ON a.id = b.id WHERE b.id = ? LIMIT 1`;

export async function getSellerProfile(sellerId: number, shopId?: number | null) {
  const row = (await query(shopId ? shopProfileSql : sellerProfileSql, [shopId ?? sellerId]))[0];
  if (!row) throw new OrderError("NOT_FOUND", "Vendeur introuvable");
  return addAssetUrls(row);
}

export async function updateSellerProfile(sellerId: number, input: SellerProfileInput, shopId?: number | null) {
  await getSellerProfile(sellerId, shopId);
  const fee = Math.max(0, Math.round(input.deliveryFee ?? 0));
  const boutiqueId = shopId ?? sellerId;
  // Le compte vendeur est la ligne table_admin_boutique : c'est elle qui fait foi, et c'est la seule dont l'échec doit bloquer.
  console.log("[updateSellerProfile] début", { sellerId, shopId, boutiqueId });
  await getPool().query(
    "UPDATE table_admin_boutique SET namestore = ?, description = ?, phone = ?, phone1 = ?, adresse = ?, fraislivraison = ?, updationDate = NOW() WHERE id = ?",
    [fit(input.name, 255), (input.detail ?? "").trim(), fit(input.phone, 125), fit(input.phone1, 125), (input.address ?? "").trim(), fee, boutiqueId],
  );
  // Copie dans `admin` (présentation publique) : colonnes plus courtes (detail 400, phone 45), donc tronquée, et jamais bloquante.
  console.log("[updateSellerProfile] table_admin_boutique mise à jour");
  try {
    await getPool().query("UPDATE admin SET namestore = ?, phone = ?, detail = ? WHERE id = ?", [fit(input.name, 255), fit(input.phone, 45), fit(input.detail, 400), boutiqueId]);
  } catch (error) {
    console.error("[updateSellerProfile] synchronisation admin ignorée", error instanceof Error ? error.message : error);
  }
  return getSellerProfile(sellerId, shopId);
}

/** Photo de profil de la boutique : envoi vers Cloudinary puis enregistrement du nom de fichier dans table_admin_boutique.previewbtq. */
export async function updateSellerImage(sellerId: number, input: { base64: string; mime: UploadMime }, shopId?: number | null) {
  await getSellerProfile(sellerId, shopId);
  const boutiqueId = shopId ?? sellerId;
  let uploaded: { filename: string };
  try {
    uploaded = await uploadImage({ base64: input.base64, mime: input.mime, prefix: `boutique-${boutiqueId}` });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "IMAGE_SIZE") throw new OrderError("INVALID", "Image trop lourde (3 Mo maximum).");
    if (code === "IMAGE_TYPE") throw new OrderError("INVALID", "Format d’image invalide (JPG, PNG ou WebP).");
    if (code === "IMAGE_MODERATED") throw new OrderError("INVALID", "Cette image a été refusée par le filtre de contenu. Choisissez-en une autre.");
    if (code === "CLOUDINARY_NOT_CONFIGURED") throw new OrderError("INVALID", "Envoi d’images non configuré sur le serveur.");
    throw new OrderError("INVALID", "Échec de l’envoi de l’image, réessayez.");
  }
  await getPool().query("UPDATE table_admin_boutique SET previewbtq = ? WHERE id = ?", [uploaded.filename, boutiqueId]);
  return getSellerProfile(sellerId, shopId);
}


// --- Signalements d'articles (modération) -------------------------------------

export const REPORT_REASONS = ["choquant", "illegal", "fausse_annonce", "autre"] as const;
let reportsTableReady = false;

async function ensureReportsTable() {
  if (reportsTableReady) return;
  await getPool().query(`CREATE TABLE IF NOT EXISTS ikia_signalements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    seller_id INT NULL,
    reason VARCHAR(30) NOT NULL,
    comment VARCHAR(300) NOT NULL DEFAULT '',
    customer_id INT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'nouveau',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_signal_product (product_id),
    INDEX idx_signal_status (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  reportsTableReady = true;
}

/** Enregistre le signalement d'un article (le client peut être anonyme). */
export async function reportProduct(input: { productId: number; reason: string; comment?: string; customerId?: number | null }) {
  const product = (await query("SELECT id, adminid FROM products WHERE id = ? LIMIT 1", [input.productId]))[0];
  if (!product) throw new OrderError("NOT_FOUND", "Article introuvable");
  await ensureReportsTable();
  await getPool().query(
    "INSERT INTO ikia_signalements (product_id, seller_id, reason, comment, customer_id) VALUES (?, ?, ?, ?, ?)",
    [input.productId, Number(product.adminid) || null, input.reason, (input.comment ?? "").slice(0, 300), input.customerId ?? null],
  );
  return { ok: true };
}
