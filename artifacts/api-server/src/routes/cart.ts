import { Router, type IRouter } from "express";
import { db, cartItemsTable, productsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import {
  AddToCartBody,
  UpdateCartItemParams,
  UpdateCartItemBody,
  RemoveFromCartParams,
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

async function buildCart(sessionId: string) {
  const items = await db
    .select({
      id: cartItemsTable.id,
      productId: cartItemsTable.productId,
      quantity: cartItemsTable.quantity,
      product: productsTable,
    })
    .from(cartItemsTable)
    .innerJoin(productsTable, eq(cartItemsTable.productId, productsTable.id))
    .where(eq(cartItemsTable.sessionId, sessionId));

  const formatted = items.map((item) => ({
    id: item.id,
    productId: item.productId,
    quantity: item.quantity,
    product: formatProduct(item.product),
  }));

  const total = formatted.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);
  const itemCount = formatted.reduce((sum, item) => sum + item.quantity, 0);

  return { items: formatted, total: Math.round(total * 100) / 100, itemCount };
}

router.get("/cart", async (req, res): Promise<void> => {
  const sessionId = (req.query.sessionId as string) || (req.headers["x-session-id"] as string) || "default";
  res.json(await buildCart(sessionId));
});

router.delete("/cart", async (req, res): Promise<void> => {
  const sessionId = (req.query.sessionId as string) || (req.headers["x-session-id"] as string) || "default";
  await db.delete(cartItemsTable).where(eq(cartItemsTable.sessionId, sessionId));
  res.json(await buildCart(sessionId));
});

router.post("/cart/items", async (req, res): Promise<void> => {
  const parsed = AddToCartBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { productId, quantity, sessionId = "default" } = parsed.data;

  // Check product exists and has stock
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  // Upsert cart item
  const [existing] = await db
    .select()
    .from(cartItemsTable)
    .where(and(eq(cartItemsTable.sessionId, sessionId), eq(cartItemsTable.productId, productId)));

  if (existing) {
    await db
      .update(cartItemsTable)
      .set({ quantity: existing.quantity + quantity })
      .where(eq(cartItemsTable.id, existing.id));
  } else {
    await db.insert(cartItemsTable).values({ sessionId, productId, quantity });
  }

  res.json(await buildCart(sessionId));
});

router.put("/cart/items/:cartItemId", async (req, res): Promise<void> => {
  const params = UpdateCartItemParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateCartItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [item] = await db.select().from(cartItemsTable).where(eq(cartItemsTable.id, params.data.cartItemId));
  if (!item) {
    res.status(404).json({ error: "Cart item not found" });
    return;
  }

  if (parsed.data.quantity <= 0) {
    await db.delete(cartItemsTable).where(eq(cartItemsTable.id, params.data.cartItemId));
  } else {
    await db
      .update(cartItemsTable)
      .set({ quantity: parsed.data.quantity })
      .where(eq(cartItemsTable.id, params.data.cartItemId));
  }

  res.json(await buildCart(item.sessionId));
});

router.delete("/cart/items/:cartItemId", async (req, res): Promise<void> => {
  const params = RemoveFromCartParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [item] = await db.select().from(cartItemsTable).where(eq(cartItemsTable.id, params.data.cartItemId));
  if (!item) {
    res.status(404).json({ error: "Cart item not found" });
    return;
  }

  const sessionId = item.sessionId;
  await db.delete(cartItemsTable).where(eq(cartItemsTable.id, params.data.cartItemId));
  res.json(await buildCart(sessionId));
});

export default router;
