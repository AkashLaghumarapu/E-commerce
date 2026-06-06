import { Router, type IRouter } from "express";
import {
  getPersonalizedRecommendations,
  getSimilarProducts,
} from "../lib/recommendationEngine";
import { GetRecommendationsQueryParams, GetSimilarProductsQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/recommendations", async (req, res): Promise<void> => {
  const parsed = GetRecommendationsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { sessionId, limit = 8 } = parsed.data;
  const result = await getPersonalizedRecommendations(sessionId, limit);

  res.json({
    products: result.products.map((p) => ({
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
      createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt),
    })),
    reason: result.reason,
    basedOn: result.basedOn,
  });
});

router.get("/recommendations/similar", async (req, res): Promise<void> => {
  const parsed = GetSimilarProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { productId, limit = 6 } = parsed.data;
  const similar = await getSimilarProducts(productId, limit);

  res.json(
    similar.map((p) => ({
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
      createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt),
    }))
  );
});

export default router;
