import { Link } from "wouter";
import { ArrowLeft, ShoppingCart, Star, Check, X, GitCompareArrows } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCompare } from "@/context/compare-context";
import { formatCurrency } from "@/lib/format";
import { useAddToCart } from "@workspace/api-client-react";
import { useSession } from "@/hooks/use-session";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Product } from "@workspace/api-client-react";

function RowLabel({ label }: { label: string }) {
  return (
    <td className="py-4 px-4 text-sm font-medium text-muted-foreground bg-muted/30 border-r w-36 shrink-0">
      {label}
    </td>
  );
}

function StarDisplay({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-4 w-4 ${i < Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`}
        />
      ))}
      <span className="text-sm ml-1">{rating.toFixed(1)}</span>
    </div>
  );
}

export default function Compare() {
  const { compareList, removeFromCompare, clearCompare } = useCompare();
  const { sessionId } = useSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const addToCart = useAddToCart();

  const handleAddToCart = (product: Product) => {
    if (!sessionId) return;
    addToCart.mutate(
      { data: { productId: product.id, quantity: 1, sessionId } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["cart", sessionId] });
          toast({ title: "Added to cart", description: `${product.name} added.` });
        },
      }
    );
  };

  if (compareList.length === 0) {
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <GitCompareArrows className="h-16 w-16 mx-auto text-muted-foreground/40 mb-4" />
        <h2 className="text-2xl font-bold mb-2">No products to compare</h2>
        <p className="text-muted-foreground mb-6">
          Go to the products page and click "Compare" on up to 3 items.
        </p>
        <Link href="/products">
          <Button>Browse Products</Button>
        </Link>
      </div>
    );
  }

  const allTags = Array.from(new Set(compareList.flatMap((p) => p.tags ?? [])));

  const rows: { label: string; render: (p: Product) => React.ReactNode }[] = [
    {
      label: "Image",
      render: (p) => (
        <Link href={`/products/${p.id}`}>
          <img src={p.imageUrl} alt={p.name} className="w-full aspect-square object-cover rounded-lg hover:opacity-90 transition-opacity" />
        </Link>
      ),
    },
    {
      label: "Name",
      render: (p) => (
        <Link href={`/products/${p.id}`} className="font-semibold hover:text-primary transition-colors">
          {p.name}
        </Link>
      ),
    },
    {
      label: "Price",
      render: (p) => (
        <div>
          <span className="text-xl font-bold">{formatCurrency(p.price)}</span>
          {p.originalPrice && p.originalPrice > p.price && (
            <span className="text-sm text-muted-foreground line-through ml-2">
              {formatCurrency(p.originalPrice)}
            </span>
          )}
        </div>
      ),
    },
    {
      label: "Category",
      render: (p) => (
        <Badge variant="secondary" className="capitalize">{p.category}</Badge>
      ),
    },
    {
      label: "Rating",
      render: (p) => (
        <div>
          <StarDisplay rating={p.rating} />
          <p className="text-xs text-muted-foreground mt-1">{p.reviewCount} reviews</p>
        </div>
      ),
    },
    {
      label: "In Stock",
      render: (p) =>
        p.stock > 0 ? (
          <div className="flex items-center gap-1.5 text-green-600">
            <Check className="h-4 w-4" />
            <span className="text-sm font-medium">{p.stock} left</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-red-500">
            <X className="h-4 w-4" />
            <span className="text-sm font-medium">Out of stock</span>
          </div>
        ),
    },
    {
      label: "Featured",
      render: (p) =>
        p.isFeatured ? (
          <Check className="h-5 w-5 text-green-600" />
        ) : (
          <X className="h-5 w-5 text-muted-foreground/40" />
        ),
    },
    ...allTags.map((tag) => ({
      label: `Tag: ${tag}`,
      render: (p: Product) =>
        p.tags?.includes(tag) ? (
          <Check className="h-5 w-5 text-green-600" />
        ) : (
          <X className="h-5 w-5 text-muted-foreground/40" />
        ),
    })),
    {
      label: "Description",
      render: (p) => (
        <p className="text-sm text-muted-foreground leading-relaxed">{p.description}</p>
      ),
    },
    {
      label: "Action",
      render: (p) => (
        <div className="flex flex-col gap-2">
          <Button
            size="sm"
            className="w-full gap-2"
            onClick={() => handleAddToCart(p)}
            disabled={p.stock === 0}
          >
            <ShoppingCart className="h-4 w-4" />
            Add to Cart
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="w-full text-muted-foreground"
            onClick={() => removeFromCompare(p.id)}
          >
            Remove
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="container mx-auto px-4 py-8 pb-32">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Link href="/products">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <GitCompareArrows className="h-6 w-6 text-primary" />
              Compare Products
            </h1>
            <p className="text-muted-foreground text-sm">
              Comparing {compareList.length} product{compareList.length > 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={clearCompare}>
          Clear All
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full border-collapse">
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                <RowLabel label={row.label} />
                {compareList.map((product) => (
                  <td key={product.id} className="py-4 px-6 align-top border-r last:border-r-0 w-[calc((100%-9rem)/3)]">
                    {row.render(product)}
                  </td>
                ))}
                {Array.from({ length: 3 - compareList.length }).map((_, i) => (
                  <td key={`empty-${i}`} className="py-4 px-6 border-r last:border-r-0 bg-muted/10" />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
