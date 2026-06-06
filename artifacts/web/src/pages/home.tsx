import { useGetFeaturedProducts, useGetTrendingProducts, useGetRecommendations, useListCategories } from "@workspace/api-client-react";
import { useSession } from "@/hooks/use-session";
import { ProductCard } from "@/components/product/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "wouter";

export default function Home() {
  const { sessionId } = useSession();

  const { data: featured, isLoading: featuredLoading } = useGetFeaturedProducts();
  const { data: trending, isLoading: trendingLoading } = useGetTrendingProducts();
  const { data: categories, isLoading: categoriesLoading } = useListCategories();
  const { data: recommendations, isLoading: recommendationsLoading } = useGetRecommendations(
    { sessionId },
    { query: { enabled: !!sessionId, queryKey: ["recommendations", sessionId] } }
  );

  return (
    <div className="flex flex-col gap-16 pb-16">
      {/* Hero Section */}
      <section className="relative bg-primary/5 border-b border-primary/10 overflow-hidden">
        <div className="container mx-auto px-4 py-24 md:py-32 flex flex-col md:flex-row items-center gap-8">
          <div className="flex-1 space-y-6 z-10">
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-foreground">
              Discover Quality. <br />
              <span className="text-primary">Powered by AI.</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-xl">
              Shop with confidence using our fake-review detection system and personalized recommendations that understand what you love.
            </p>
            <div className="flex items-center gap-4 pt-4">
              <Button size="lg" asChild>
                <Link href="/products">
                  Shop Now <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/products?sort=popular">Trending</Link>
              </Button>
            </div>
          </div>
          <div className="flex-1 relative z-10 hidden md:block">
            <div className="aspect-video bg-gradient-to-tr from-primary/20 to-accent/20 rounded-2xl border border-primary/10 shadow-2xl flex items-center justify-center p-8 relative overflow-hidden">
              <Sparkles className="absolute top-8 left-8 text-primary/40 h-16 w-16" />
              <div className="text-center space-y-4">
                 <div className="bg-background/80 backdrop-blur-sm p-6 rounded-xl border border-border shadow-lg">
                    <h3 className="font-bold text-lg mb-2">AI Trust Score</h3>
                    <div className="w-full bg-muted rounded-full h-3 mb-2">
                       <div className="bg-green-500 h-3 rounded-full" style={{ width: '92%' }}></div>
                    </div>
                    <p className="text-xs text-muted-foreground">92% Authentic Reviews</p>
                 </div>
                 <div className="bg-background/80 backdrop-blur-sm p-6 rounded-xl border border-border shadow-lg ml-12">
                    <h3 className="font-bold text-lg mb-2">Smart Match</h3>
                    <p className="text-sm text-muted-foreground">Because you bought Headphones</p>
                 </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI Recommendations */}
      {sessionId && (recommendationsLoading || (recommendations && recommendations.products.length > 0)) && (
        <section className="container mx-auto px-4">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground">Recommended for You</h2>
              {recommendations && (
                <p className="text-sm text-muted-foreground">{recommendations.reason}</p>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recommendationsLoading
              ? Array(4).fill(0).map((_, i) => <ProductSkeleton key={i} />)
              : recommendations?.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
          </div>
        </section>
      )}

      {/* Featured Products */}
      <section className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold text-foreground">Featured Selection</h2>
          <Button variant="ghost" asChild>
            <Link href="/products">View All <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredLoading
            ? Array(4).fill(0).map((_, i) => <ProductSkeleton key={i} />)
            : featured?.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
        </div>
      </section>

      {/* Categories */}
      <section className="container mx-auto px-4">
        <h2 className="text-2xl font-bold text-foreground mb-8">Shop by Category</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {categoriesLoading
            ? Array(6).fill(0).map((_, i) => <CategorySkeleton key={i} />)
            : categories?.map((category) => (
                <Link key={category.id} href={`/products?category=${category.slug}`}>
                  <div className="group cursor-pointer bg-card hover:bg-primary/5 border rounded-xl p-6 text-center transition-colors flex flex-col items-center justify-center gap-3 aspect-square">
                    {category.imageUrl ? (
                      <img src={category.imageUrl} alt={category.name} className="w-12 h-12 object-contain" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xl">
                        {category.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <h3 className="font-semibold group-hover:text-primary transition-colors">{category.name}</h3>
                      <p className="text-xs text-muted-foreground">{category.productCount} items</p>
                    </div>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* Trending Products */}
      <section className="container mx-auto px-4">
        <h2 className="text-2xl font-bold text-foreground mb-8">Trending Now</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {trendingLoading
            ? Array(4).fill(0).map((_, i) => <ProductSkeleton key={i} />)
            : trending?.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
        </div>
      </section>
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="aspect-square w-full rounded-xl" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-1/4" />
      <Skeleton className="h-10 w-full mt-2" />
    </div>
  );
}

function CategorySkeleton() {
  return <Skeleton className="aspect-square w-full rounded-xl" />;
}
