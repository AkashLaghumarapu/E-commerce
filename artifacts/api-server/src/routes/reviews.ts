import { Router, type IRouter } from "express";
import { db, reviewsTable, productsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { ListProductReviewsParams, CreateReviewParams, CreateReviewBody, AnalyzeReviewParams } from "@workspace/api-zod";
import { detectFakeReview } from "../lib/fakeReviewDetector";

const router: IRouter = Router();

function formatReview(r: typeof reviewsTable.$inferSelect) {
  return {
    id: r.id,
    productId: r.productId,
    authorName: r.authorName,
    rating: r.rating,
    comment: r.comment,
    isFake: r.isFake,
    fakeScore: Number(r.fakeScore),
    fakeReasons: r.fakeReasons,
    helpfulCount: r.helpfulCount,
    createdAt: r.createdAt.toISOString(),
  };
}

router.get("/products/:productId/reviews", async (req, res): Promise<void> => {
  const params = ListProductReviewsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const reviews = await db
    .select()
    .from(reviewsTable)
    .where(eq(reviewsTable.productId, params.data.productId))
    .orderBy(sql`${reviewsTable.createdAt} DESC`);

  res.json(reviews.map(formatReview));
});

router.post("/products/:productId/reviews", async (req, res): Promise<void> => {
  const pathParams = CreateReviewParams.safeParse(req.params);
  if (!pathParams.success) {
    res.status(400).json({ error: pathParams.error.message });
    return;
  }

  const parsed = CreateReviewBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { authorName, rating, comment, sessionId } = parsed.data;
  const productId = pathParams.data.productId;

  // Check product exists
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  // Run AI fake detection
  const detection = detectFakeReview(comment, rating, authorName);

  const [review] = await db.insert(reviewsTable).values({
    productId,
    authorName,
    rating,
    comment,
    isFake: detection.isFake,
    fakeScore: String(detection.fakeScore),
    fakeReasons: detection.reasons,
    sessionId: sessionId ?? null,
  }).returning();

  // Update product rating and review count
  const allReviews = await db
    .select({ rating: reviewsTable.rating })
    .from(reviewsTable)
    .where(eq(reviewsTable.productId, productId));

  const avgRating = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;

  await db
    .update(productsTable)
    .set({
      rating: String(Math.round(avgRating * 100) / 100),
      reviewCount: allReviews.length,
    })
    .where(eq(productsTable.id, productId));

  res.status(201).json(formatReview(review));
});

router.post("/reviews/:reviewId/analyze", async (req, res): Promise<void> => {
  const params = AnalyzeReviewParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [review] = await db.select().from(reviewsTable).where(eq(reviewsTable.id, params.data.reviewId));
  if (!review) {
    res.status(404).json({ error: "Review not found" });
    return;
  }

  // Re-analyze with fresh detection
  const detection = detectFakeReview(review.comment, review.rating, review.authorName);

  // Update stored values
  await db
    .update(reviewsTable)
    .set({
      isFake: detection.isFake,
      fakeScore: String(detection.fakeScore),
      fakeReasons: detection.reasons,
    })
    .where(eq(reviewsTable.id, review.id));

  res.json({
    reviewId: review.id,
    isFake: detection.isFake,
    fakeScore: detection.fakeScore,
    confidence: detection.confidence,
    reasons: detection.reasons,
    recommendation: detection.recommendation,
  });
});

export default router;
