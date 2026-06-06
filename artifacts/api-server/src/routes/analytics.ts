import { Router, type IRouter } from "express";
import { db, productsTable, ordersTable, orderItemsTable, usersTable, reviewsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { GetReviewSummaryParams } from "@workspace/api-zod";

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

router.get("/analytics/dashboard", async (_req, res): Promise<void> => {
  const [
    productsCount,
    ordersCount,
    revenueResult,
    usersCount,
    reviewsCount,
    fakeReviewsCount,
    categoryStats,
    recentOrders,
  ] = await Promise.all([
    db.select({ count: sql<number>`COUNT(*)` }).from(productsTable),
    db.select({ count: sql<number>`COUNT(*)` }).from(ordersTable),
    db.select({ total: sql<number>`COALESCE(SUM(CAST(total AS NUMERIC)), 0)` }).from(ordersTable),
    db.select({ count: sql<number>`COUNT(*)` }).from(usersTable),
    db.select({ count: sql<number>`COUNT(*)` }).from(reviewsTable),
    db.select({ count: sql<number>`COUNT(*)` }).from(reviewsTable).where(eq(reviewsTable.isFake, true)),
    db
      .select({
        category: productsTable.category,
        count: sql<number>`COUNT(DISTINCT ${orderItemsTable.id})`,
        revenue: sql<number>`COALESCE(SUM(CAST(${orderItemsTable.unitPrice} AS NUMERIC) * ${orderItemsTable.quantity}), 0)`,
      })
      .from(orderItemsTable)
      .innerJoin(productsTable, eq(orderItemsTable.productId, productsTable.id))
      .groupBy(productsTable.category)
      .orderBy(sql`SUM(CAST(${orderItemsTable.unitPrice} AS NUMERIC) * ${orderItemsTable.quantity}) DESC`)
      .limit(6),
    db.select().from(ordersTable).orderBy(sql`${ordersTable.createdAt} DESC`).limit(5),
  ]);

  // Build recent orders with items
  const recentOrdersWithItems = await Promise.all(
    recentOrders.map(async (order) => {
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
    })
  );

  res.json({
    totalProducts: Number(productsCount[0].count),
    totalOrders: Number(ordersCount[0].count),
    totalRevenue: Math.round(Number(revenueResult[0].total) * 100) / 100,
    totalUsers: Number(usersCount[0].count),
    totalReviews: Number(reviewsCount[0].count),
    fakeReviewsDetected: Number(fakeReviewsCount[0].count),
    topCategories: categoryStats.map((c) => ({
      category: c.category,
      count: Number(c.count),
      revenue: Math.round(Number(c.revenue) * 100) / 100,
    })),
    recentOrders: recentOrdersWithItems,
  });
});

router.get("/analytics/review-summary/:productId", async (req, res): Promise<void> => {
  const params = GetReviewSummaryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const allReviews = await db
    .select()
    .from(reviewsTable)
    .where(eq(reviewsTable.productId, params.data.productId));

  const total = allReviews.length;
  const suspicious = allReviews.filter((r) => r.isFake).length;
  const authentic = total - suspicious;

  const avgRating = total > 0
    ? allReviews.reduce((sum, r) => sum + r.rating, 0) / total
    : 0;

  const authenticReviews = allReviews.filter((r) => !r.isFake);
  const authenticRating = authenticReviews.length > 0
    ? authenticReviews.reduce((sum, r) => sum + r.rating, 0) / authenticReviews.length
    : 0;

  const trustScore = total > 0
    ? Math.round((authentic / total) * 100) / 100
    : 1;

  res.json({
    productId: params.data.productId,
    totalReviews: total,
    authenticReviews: authentic,
    suspiciousReviews: suspicious,
    averageRating: Math.round(avgRating * 100) / 100,
    authenticRating: Math.round(authenticRating * 100) / 100,
    trustScore,
  });
});

export default router;
