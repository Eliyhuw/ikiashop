import crypto from "node:crypto";
import fs from "node:fs";
import mysql, { type Pool, type PoolConnection, type RowDataPacket } from "mysql2/promise";
import bcrypt from "bcryptjs";

type LegacyRow = RowDataPacket & Record<string, unknown>;

let pool: Pool | null = null;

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

function addAssetUrls<T extends LegacyRow>(row: T) {
  return {
    ...row,
    imageUrl: assetUrl(row.image1, env("LEGACY_PRODUCT_ASSET_BASE_URL") || env("LEGACY_ASSET_BASE_URL")),
    image2Url: assetUrl(row.image2, env("LEGACY_PRODUCT_ASSET_BASE_URL") || env("LEGACY_ASSET_BASE_URL")),
    image3Url: assetUrl(row.image3, env("LEGACY_PRODUCT_ASSET_BASE_URL") || env("LEGACY_ASSET_BASE_URL")),
    logoUrl: assetUrl(row.image, env("LEGACY_STORE_ASSET_BASE_URL")),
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
  const ssl = caPath && fs.existsSync(caPath)
    ? { ca: fs.readFileSync(caPath), rejectUnauthorized: false }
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
  const rows = await query(
    `SELECT a.id, TRIM(COALESCE(b.namestore, a.namestore)) AS name,
            TRIM(COALESCE(b.phone, a.phone)) AS phone,
            b.phone1, b.adresse AS address, b.fraislivraison AS deliveryFee,
            b.telegram_chat_id AS telegramChatId,
            a.image, a.detail
       FROM admin a
       LEFT JOIN table_admin_boutique b ON b.id = a.id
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
         p.categoryid AS categoryId, TRIM(c.categoryName) AS categoryName,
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
  const where: string[] = ["p.qty > 0", "p.productAvailability <> 'Indisponible'"];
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

async function findByLogin(table: "users" | "table_admin_boutique", login: string) {
  const field = table === "users" ? "contactno" : "phone";
  const rows = await query(table === "users"
    ? `SELECT id, name, contactno AS phone, password, shippingAddress, shippingCity, shippingState, shippingpincode FROM users WHERE contactno = ? LIMIT 1`
    : `SELECT id, username, namestore AS name, phone, phone1, password, adresse AS address, fraislivraison AS deliveryFee, telegram_chat_id AS telegramChatId FROM table_admin_boutique WHERE ${field} = ? OR phone1 = ? OR username = ? LIMIT 1`,
    table === "users" ? [login] : [login, login, login]);
  return rows[0] ?? null;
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

export async function loginLegacy(role: "customer" | "seller", login: string, password: string) {
  const row = await findByLogin(role === "customer" ? "users" : "table_admin_boutique", login);
  if (!row || typeof row.password !== "string" || !(await verifyPassword(password, row.password))) return null;
  const { password: _password, ...safeRow } = row;
  return { role, ...safeRow };
}

export type CreateOrderItem = { productId: number; quantity: number; sellerId: number };

export async function createCashOnDeliveryOrder(input: {
  userId: number;
  items: CreateOrderItem[];
}) {
  if (!input.items.length) throw new Error("Le panier est vide");
  const connection = await getPool().getConnection();
  const code = `CMD-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
  try {
    await connection.beginTransaction();
    for (const item of input.items) {
      const [result] = await connection.execute<mysql.ResultSetHeader>(
        `INSERT INTO orders (userId, adminId, productId, quantity, codeOrdre, paymentMethod, orderStatus)
         SELECT ?, p.adminid, CAST(p.id AS CHAR), ?, ?, 'livraison', 'en attente'
           FROM products p WHERE p.id = ? AND p.adminid = ? AND p.qty >= ?`,
        [input.userId, item.quantity, code, item.productId, item.sellerId, item.quantity],
      );
      if (!result.affectedRows) throw new Error(`Produit indisponible: ${item.productId}`);
      await connection.execute(`UPDATE products SET qty = qty - ? WHERE id = ? AND qty >= ?`, [item.quantity, item.productId, item.quantity]);
    }
    await connection.commit();
    return { code, paymentMethod: "livraison" as const };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function listCustomerOrders(userId: number) {
  return query(
    `SELECT o.codeOrdre AS code, o.orderDate, o.paymentMethod, o.orderStatus,
            SUM(o.quantity * COALESCE(p.productPrice, 0)) AS total,
            COUNT(*) AS lineCount
       FROM orders o LEFT JOIN products p ON p.id = CAST(o.productId AS UNSIGNED)
      WHERE o.userId = ? GROUP BY o.codeOrdre, o.orderDate, o.paymentMethod, o.orderStatus
      ORDER BY o.orderDate DESC`, [userId]);
}

export async function listSellerOrders(sellerId: number) {
  return query(
    `SELECT o.id, o.codeOrdre AS code, o.orderDate, o.paymentMethod, o.orderStatus,
            o.userId, u.name AS customerName, u.contactno AS customerPhone,
            p.productName AS productName, o.quantity, p.productPrice AS unitPrice
       FROM orders o
       LEFT JOIN users u ON u.id = o.userId
       LEFT JOIN products p ON p.id = CAST(o.productId AS UNSIGNED)
      WHERE o.adminId = ? ORDER BY o.orderDate DESC`, [sellerId]);
}

export async function updateOrderStatus(orderId: number, sellerId: number, status: string) {
  const allowed = new Set(["en attente", "confirmée", "en préparation", "prête", "livrée", "annulée"]);
  if (!allowed.has(status)) throw new Error("Statut de commande invalide");
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute<mysql.ResultSetHeader>(
      `UPDATE orders SET orderStatus = ? WHERE id = ? AND adminId = ?`, [status, orderId, sellerId]);
    if (!result.affectedRows) throw new Error("Commande introuvable");
    await connection.execute(`INSERT INTO ordertrackhistory (orderId, status, remark) VALUES (?, ?, ?)`, [orderId, status, "Mise à jour depuis Ikiashop"]);
    await connection.commit();
    return { success: true, status };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}
