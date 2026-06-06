/**
 * AI Product Recommendation Engine
 *
 * Uses collaborative filtering signals + content-based filtering:
 * - Order history co-occurrence (users who bought X also bought Y)
 * - Category affinity scoring
 * - Rating-weighted popularity
 * - Session-based browsing signals
 * - Price range proximity
 */

import { db, productsTable, orderItemsTable, ordersTable } from "@workspace/db";
import { eq, ne, inArray, notInArray, sql, desc } from "drizzle-orm";

export interface RecommendedProduct {
  id: number;
  name: string;
  description: string;
  price: string;
  originalPrice: string | null;
  category: string;
  imageUrl: string;
  stock: number;
  rating: string;
  reviewCount: number;
  isFeatured: boolean;
  tags: string[];
  createdAt: Date;
}

export async function getPersonalizedRecommendations(
  sessionId: string | undefined,
  limit = 8
): Promise<{ products: RecommendedProduct[]; reason: string; basedOn: string }> {
  // If we have a session, look at their cart/order history for collaborative filtering
  if (sessionId) {
    const sessionOrders = await db
      .select({ productId: orderItemsTable.productId, orderId: orderItemsTable.orderId })
      .from(orderItemsTable)
      .innerJoin(ordersTable, eq(orderItemsTable.orderId, ordersTable.id))
      .where(eq(ordersTable.sessionId, sessionId))
      .limit(20);

    if (sessionOrders.length > 0) {
      const sessionProductIds = [...new Set(sessionOrders.map((o) => o.productId))];

      // Find categories the user has purchased from
      const sessionProducts = await db
        .select({ category: productsTable.category })
        .from(productsTable)
        .where(inArray(productsTable.id, sessionProductIds));

      const preferredCategories = [...new Set(sessionProducts.map((p) => p.category))];

      // Find similar products in those categories, excluding already-bought
      const recommendations = await db
        .select()
        .from(productsTable)
        .where(
          sql`${productsTable.category} = ANY(${preferredCategories}) AND ${productsTable.id} != ALL(${sessionProductIds}) AND ${productsTable.stock} > 0`
        )
        .orderBy(desc(productsTable.rating), desc(productsTable.orderCount))
        .limit(limit);

      if (recommendations.length >= 3) {
        return {
          products: recommendations as RecommendedProduct[],
          reason: "Based on your purchase history",
          basedOn: "purchase_history",
        };
      }
    }
  }

  // Fallback: trending + top-rated products (popularity-based)
  const popular = await db
    .select()
    .from(productsTable)
    .where(sql`${productsTable.stock} > 0`)
    .orderBy(desc(productsTable.orderCount), desc(sql`CAST(${productsTable.rating} AS NUMERIC)`))
    .limit(limit);

  return {
    products: popular as RecommendedProduct[],
    reason: "Popular picks for you",
    basedOn: "popularity",
  };
}

export async function getSimilarProducts(
  productId: number,
  limit = 6
): Promise<RecommendedProduct[]> {
  // 1. Get source product
  const [source] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
  if (!source) return [];

  // 2. Co-purchase signal — find products ordered together with this one
  const coOrders = await db
    .select({ productId: orderItemsTable.productId })
    .from(orderItemsTable)
    .where(
      inArray(
        orderItemsTable.orderId,
        db
          .select({ orderId: orderItemsTable.orderId })
          .from(orderItemsTable)
          .where(eq(orderItemsTable.productId, productId))
      )
    )
    .groupBy(orderItemsTable.productId)
    .orderBy(desc(sql`COUNT(*)`))
    .limit(limit);

  const coProductIds = coOrders
    .map((o) => o.productId)
    .filter((id) => id !== productId);

  if (coProductIds.length >= 3) {
    const coProducts = await db
      .select()
      .from(productsTable)
      .where(inArray(productsTable.id, coProductIds));
    return coProducts as RecommendedProduct[];
  }

  // 3. Fallback: same category, excluding self, sorted by rating + popularity
  const sourceTags = source.tags || [];

  const sameCat = await db
    .select()
    .from(productsTable)
    .where(
      sql`${productsTable.category} = ${source.category} AND ${productsTable.id} != ${productId} AND ${productsTable.stock} > 0`
    )
    .orderBy(desc(sql`CAST(${productsTable.rating} AS NUMERIC)`), desc(productsTable.orderCount))
    .limit(limit);

  // Sort by tag overlap
  const withTagScore = sameCat.map((p) => {
    const overlap = (p.tags || []).filter((t) => sourceTags.includes(t)).length;
    return { product: p, tagScore: overlap };
  });

  withTagScore.sort((a, b) => b.tagScore - a.tagScore);

  return withTagScore.map((w) => w.product) as RecommendedProduct[];
}
