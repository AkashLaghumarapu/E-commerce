import { useState } from "react";
import { useListProducts, useListCategories, ListProductsSortBy } from "@workspace/api-client-react";
import { ProductCard } from "@/components/product/product-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocation } from "wouter";
import { Search, SlidersHorizontal } from "lucide-react";

export default function Products() {
  const [location] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [sortBy, setSortBy] = useState<ListProductsSortBy>(
    (searchParams.get("sort") as ListProductsSortBy) || ListProductsSortBy.newest
  );
  
  const { data: productResponse, isLoading } = useListProducts({
    search: search || undefined,
    category: category !== "all" ? category : undefined,
    sortBy,
    limit: 20
  });

  const { data: categories } = useListCategories();

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row gap-8">
        
        {/* Sidebar Filters */}
        <div className="w-full md:w-64 space-y-6">
          <div>
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5" /> Filters
            </h2>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Search</label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    placeholder="Search products..." 
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              
              <div>
                <label className="text-sm font-medium mb-1.5 block">Category</label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories?.map((c) => (
                      <SelectItem key={c.id} value={c.slug}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Sort By</label>
                <Select value={sortBy} onValueChange={(val) => setSortBy(val as ListProductsSortBy)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ListProductsSortBy.newest}>Newest</SelectItem>
                    <SelectItem value={ListProductsSortBy.popular}>Popular</SelectItem>
                    <SelectItem value={ListProductsSortBy.rating}>Top Rated</SelectItem>
                    <SelectItem value={ListProductsSortBy.price_asc}>Price: Low to High</SelectItem>
                    <SelectItem value={ListProductsSortBy.price_desc}>Price: High to Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <Button 
                variant="outline" 
                className="w-full"
                onClick={() => {
                  setSearch("");
                  setCategory("all");
                  setSortBy(ListProductsSortBy.newest);
                }}
              >
                Clear Filters
              </Button>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1">
          <div className="mb-6">
            <h1 className="text-2xl font-bold">
              {category ? categories?.find(c => c.slug === category)?.name || 'Products' : 'All Products'}
            </h1>
            <p className="text-muted-foreground">
              {productResponse?.total || 0} products found
            </p>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array(9).fill(0).map((_, i) => (
                <div key={i} className="flex flex-col gap-4 animate-pulse">
                  <div className="bg-muted aspect-square rounded-xl"></div>
                  <div className="h-4 bg-muted w-1/3"></div>
                  <div className="h-5 bg-muted w-3/4"></div>
                </div>
              ))}
            </div>
          ) : productResponse?.products.length === 0 ? (
            <div className="text-center py-24 bg-muted/20 rounded-xl border border-dashed">
              <h3 className="text-xl font-bold mb-2">No products found</h3>
              <p className="text-muted-foreground">Try adjusting your filters or search query.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {productResponse?.products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
