import { Router, type IRouter } from "express";
import { db, productsTable } from "@workspace/db";
import { eq, ilike, sql, desc, asc } from "drizzle-orm";
import {
  ListProductsQueryParams,
  GetProductParams,
  UpdateProductParams,
  UpdateProductBody,
  DeleteProductParams,
  CreateProductBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

function formatProduct(p: typeof productsTable.$inferSelect) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    price: Number(p.price),
    originalPrice: p.originalPrice != null ? Number(p.originalPrice) : null,
    category: p.category,
    imageUrl: p.imageUrl,
    stock: p.stock,
    rating: Number(p.rating),
    reviewCount: p.reviewCount,
    isFeatured: p.isFeatured,
    tags: p.tags,
    createdAt: p.createdAt.toISOString(),
  };
}

router.get("/products/featured", async (_req, res): Promise<void> => {
  const products = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.isFeatured, true))
    .orderBy(desc(productsTable.rating))
    .limit(8);
  res.json(products.map(formatProduct));
});

router.get("/products/trending", async (_req, res): Promise<void> => {
  const products = await db
    .select()
    .from(productsTable)
    .where(sql`${productsTable.stock} > 0`)
    .orderBy(desc(productsTable.orderCount), desc(sql`CAST(${productsTable.rating} AS NUMERIC)`))
    .limit(12);
  res.json(products.map(formatProduct));
});

router.get("/products", async (req, res): Promise<void> => {
  const parsed = ListProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, category, minPrice, maxPrice, sortBy, page = 1, limit = 20 } = parsed.data;
  const offset = (page - 1) * limit;

  let conditions: ReturnType<typeof sql>[] = [];

  if (search) {
    conditions.push(sql`(${productsTable.name} ILIKE ${"%" + search + "%"} OR ${productsTable.description} ILIKE ${"%" + search + "%"})`);
  }
  if (category) {
    conditions.push(sql`${productsTable.category} = ${category}`);
  }
  if (minPrice != null) {
    conditions.push(sql`CAST(${productsTable.price} AS NUMERIC) >= ${minPrice}`);
  }
  if (maxPrice != null) {
    conditions.push(sql`CAST(${productsTable.price} AS NUMERIC) <= ${maxPrice}`);
  }

  const whereClause = conditions.length > 0
    ? sql`${conditions.reduce((acc, c, i) => i === 0 ? c : sql`${acc} AND ${c}`)}`
    : undefined;

  let orderClause;
  switch (sortBy) {
    case "price_asc":
      orderClause = asc(sql`CAST(${productsTable.price} AS NUMERIC)`);
      break;
    case "price_desc":
      orderClause = desc(sql`CAST(${productsTable.price} AS NUMERIC)`);
      break;
    case "rating":
      orderClause = desc(sql`CAST(${productsTable.rating} AS NUMERIC)`);
      break;
    case "popular":
      orderClause = desc(productsTable.orderCount);
      break;
    case "newest":
    default:
      orderClause = desc(productsTable.createdAt);
  }

  const query = whereClause
    ? db.select().from(productsTable).where(whereClause)
    : db.select().from(productsTable);

  const countQuery = whereClause
    ? db.select({ count: sql<number>`COUNT(*)` }).from(productsTable).where(whereClause)
    : db.select({ count: sql<number>`COUNT(*)` }).from(productsTable);

  const [products, countResult] = await Promise.all([
    query.orderBy(orderClause).limit(limit).offset(offset),
    countQuery,
  ]);

  res.json({
    products: products.map(formatProduct),
    total: Number(countResult[0].count),
    page,
    limit,
  });
});

router.get("/products/:productId", async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.productId));
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(formatProduct(product));
});

router.post("/products", async (req, res): Promise<void> => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [product] = await db.insert(productsTable).values({
    name: parsed.data.name,
    description: parsed.data.description,
    price: String(parsed.data.price),
    originalPrice: parsed.data.originalPrice != null ? String(parsed.data.originalPrice) : null,
    category: parsed.data.category,
    imageUrl: parsed.data.imageUrl,
    stock: parsed.data.stock,
    isFeatured: parsed.data.isFeatured ?? false,
    tags: parsed.data.tags ?? [],
  }).returning();

  res.status(201).json(formatProduct(product));
});

router.patch("/products/:productId", async (req, res): Promise<void> => {
  const params = UpdateProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.price !== undefined) updates.price = String(parsed.data.price);
  if (parsed.data.originalPrice !== undefined) updates.originalPrice = parsed.data.originalPrice != null ? String(parsed.data.originalPrice) : null;
  if (parsed.data.stock !== undefined) updates.stock = parsed.data.stock;
  if (parsed.data.isFeatured !== undefined) updates.isFeatured = parsed.data.isFeatured;

  const [product] = await db
    .update(productsTable)
    .set(updates)
    .where(eq(productsTable.id, params.data.productId))
    .returning();

  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(formatProduct(product));
});

router.delete("/products/:productId", async (req, res): Promise<void> => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [product] = await db.delete(productsTable).where(eq(productsTable.id, params.data.productId)).returning();
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
