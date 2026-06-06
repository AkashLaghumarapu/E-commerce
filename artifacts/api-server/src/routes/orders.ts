import { Router, type IRouter } from "express";
import { db, ordersTable, orderItemsTable, cartItemsTable, productsTable } from "@workspace/db";
import { eq, inArray, sql } from "drizzle-orm";
import { PlaceOrderBody, GetOrderParams } from "@workspace/api-zod";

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

async function buildOrderResponse(order: typeof ordersTable.$inferSelect) {
  const items = await db
    .select({
      id: orderItemsTable.id,
      productId: orderItemsTable.productId,
      quantity: orderItemsTable.quantity,
      unitPrice: orderItemsTable.unitPrice,
      product: productsTable,
    })
    .from(orderItemsTable)
    .innerJoin(productsTable, eq(orderItemsTable.productId, productsTable.id))
    .where(eq(orderItemsTable.orderId, order.id));

  return {
    id: order.id,
    status: order.status,
    total: Number(order.total),
    shippingAddress: order.shippingAddress,
    paymentMethod: order.paymentMethod,
    createdAt: order.createdAt.toISOString(),
    items: items.map((item) => ({
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      product: formatProduct(item.product),
    })),
  };
}

router.get("/orders", async (req, res): Promise<void> => {
  const sessionId = (req.query.sessionId as string) || (req.headers["x-session-id"] as string) || "default";
  const orders = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.sessionId, sessionId))
    .orderBy(sql`${ordersTable.createdAt} DESC`);

  const result = await Promise.all(orders.map(buildOrderResponse));
  res.json(result);
});

router.post("/orders", async (req, res): Promise<void> => {
  const parsed = PlaceOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { shippingAddress, paymentMethod, sessionId = "default" } = parsed.data;

  // Get cart items
  const cartItems = await db
    .select({
      id: cartItemsTable.id,
      productId: cartItemsTable.productId,
      quantity: cartItemsTable.quantity,
      product: productsTable,
    })
    .from(cartItemsTable)
    .innerJoin(productsTable, eq(cartItemsTable.productId, productsTable.id))
    .where(eq(cartItemsTable.sessionId, sessionId));

  if (cartItems.length === 0) {
    res.status(400).json({ error: "Cart is empty" });
    return;
  }

  const total = cartItems.reduce(
    (sum, item) => sum + Number(item.product.price) * item.quantity,
    0
  );

  // Create order
  const [order] = await db.insert(ordersTable).values({
    sessionId,
    status: "confirmed",
    total: String(Math.round(total * 100) / 100),
    shippingAddress,
    paymentMethod,
  }).returning();

  // Create order items
  await db.insert(orderItemsTable).values(
    cartItems.map((item) => ({
      orderId: order.id,
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: String(Number(item.product.price)),
    }))
  );

  // Update product order counts
  for (const item of cartItems) {
    await db
      .update(productsTable)
      .set({ orderCount: sql`${productsTable.orderCount} + ${item.quantity}` })
      .where(eq(productsTable.id, item.productId));
  }

  // Clear cart
  await db.delete(cartItemsTable).where(eq(cartItemsTable.sessionId, sessionId));

  res.status(201).json(await buildOrderResponse(order));
});

router.get("/orders/:orderId", async (req, res): Promise<void> => {
  const params = GetOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, params.data.orderId));
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  res.json(await buildOrderResponse(order));
});

export default router;
