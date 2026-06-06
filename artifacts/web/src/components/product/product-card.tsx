import { Link } from "wouter";
import { ShoppingCart, GitCompareArrows } from "lucide-react";
import { Product } from "@workspace/api-client-react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StarRating } from "@/components/ui/star-rating";
import { formatCurrency } from "@/lib/format";
import { useAddToCart } from "@workspace/api-client-react";
import { useSession } from "@/hooks/use-session";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { useCompare } from "@/context/compare-context";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { sessionId } = useSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const addToCart = useAddToCart();
  const [isHovered, setIsHovered] = useState(false);
  const { addToCompare, removeFromCompare, isInCompare, canAdd } = useCompare();

  const hasDiscount = product.originalPrice && product.originalPrice > product.price;
  const inCompare = isInCompare(product.id);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!sessionId) return;
    addToCart.mutate(
      { data: { productId: product.id, quantity: 1, sessionId } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["cart", sessionId] });
          toast({ title: "Added to cart", description: `${product.name} has been added to your cart.` });
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to add item to cart. Please try again.", variant: "destructive" });
        },
      }
    );
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    if (inCompare) {
      removeFromCompare(product.id);
    } else if (canAdd) {
      addToCompare(product);
    } else {
      toast({ title: "Limit reached", description: "You can compare up to 3 products at a time.", variant: "destructive" });
    }
  };

  return (
    <Link href={`/products/${product.id}`} className="group block h-full">
      <Card
        className="h-full overflow-hidden border-border/50 bg-card transition-all duration-300 hover:shadow-lg hover:border-primary/20 flex flex-col"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        data-testid={`card-product-${product.id}`}
      >
        <div className="relative aspect-square overflow-hidden bg-muted/20">
          {product.isFeatured && (
            <Badge className="absolute top-2 left-2 z-10 font-medium bg-primary/90 hover:bg-primary">
              Featured
            </Badge>
          )}
          {hasDiscount && (
            <Badge variant="destructive" className="absolute top-2 right-2 z-10 font-medium">
              Sale
            </Badge>
          )}
          <img
            src={product.imageUrl}
            alt={product.name}
            className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
          <div className={`absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-background/90 to-transparent translate-y-full transition-transform duration-300 ${isHovered ? "translate-y-0" : ""}`}>
            <div className="flex gap-2">
              <Button
                onClick={handleAddToCart}
                className="flex-1 shadow-lg gap-2"
                size="sm"
                disabled={addToCart.isPending}
                data-testid={`button-add-to-cart-${product.id}`}
              >
                <ShoppingCart className="h-4 w-4" />
                {addToCart.isPending ? "Adding..." : "Add to Cart"}
              </Button>
              <Button
                onClick={handleCompare}
                size="sm"
                variant={inCompare ? "default" : "outline"}
                className={cn(
                  "shadow-lg px-2.5",
                  inCompare && "bg-primary text-primary-foreground"
                )}
                title={inCompare ? "Remove from compare" : "Add to compare"}
              >
                <GitCompareArrows className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        <CardContent className="p-4 flex-1 flex flex-col">
          <div className="text-xs text-muted-foreground mb-1.5 uppercase tracking-wider font-semibold">
            {product.category}
          </div>
          <h3 className="font-semibold text-foreground line-clamp-2 mb-2 group-hover:text-primary transition-colors">
            {product.name}
          </h3>
          <div className="mt-auto">
            <StarRating rating={product.rating} count={product.reviewCount} />
          </div>
        </CardContent>

        <CardFooter className="p-4 pt-0 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-lg font-bold text-foreground">
              {formatCurrency(product.price)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-muted-foreground line-through decoration-muted-foreground/50">
                {formatCurrency(product.originalPrice!)}
              </span>
            )}
          </div>
          {inCompare && (
            <Badge variant="secondary" className="text-xs gap-1">
              <GitCompareArrows className="h-3 w-3" />
              Comparing
            </Badge>
          )}
        </CardFooter>
      </Card>
    </Link>
  );
}
