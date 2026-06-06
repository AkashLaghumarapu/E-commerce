import { Router, type IRouter } from "express";
import { db, categoriesTable, productsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/categories", async (req, res): Promise<void> => {
  const categories = await db.select().from(categoriesTable).orderBy(categoriesTable.name);

  // Get product counts per category
  const counts = await db
    .select({
      category: productsTable.category,
      count: sql<number>`COUNT(*)`,
    })
    .from(productsTable)
    .groupBy(productsTable.category);

  const countMap: Record<string, number> = {};
  for (const c of counts) {
    countMap[c.category] = Number(c.count);
  }

  const result = categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    imageUrl: cat.imageUrl,
    productCount: countMap[cat.slug] || 0,
  }));

  res.json(result);
});

export default router;
