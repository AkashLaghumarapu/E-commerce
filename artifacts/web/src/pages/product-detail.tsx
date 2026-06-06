import { useParams, Link } from "wouter";
import { useState } from "react";
import {
  useGetProduct,
  useGetReviewSummary,
  useListProductReviews,
  useGetSimilarProducts,
  useAddToCart,
  useCreateReview,
  Review,
} from "@workspace/api-client-react";
import { useSession } from "@/hooks/use-session";
import { formatCurrency, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StarRating } from "@/components/ui/star-rating";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProductCard } from "@/components/product/product-card";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  ShoppingCart,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  ArrowLeft,
  Star,
  Send,
  CheckCircle2,
  XCircle,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          className="focus:outline-none"
        >
          <Star
            className={cn(
              "h-7 w-7 transition-colors",
              (hovered || value) >= n
                ? "fill-amber-400 text-amber-400"
                : "text-muted-foreground/30"
            )}
          />
        </button>
      ))}
    </div>
  );
}

interface DetectionResult {
  fakeScore: number;
  fakeReasons: string[];
  authorName: string;
  rating: number;
  comment: string;
}

function DetectionBadge({ result }: { result: DetectionResult }) {
  const isAuthentic = result.fakeScore < 0.4;
  const isSuspicious = result.fakeScore >= 0.4 && result.fakeScore <= 0.7;
  const isFake = result.fakeScore > 0.7;

  return (
    <div
      className={cn(
        "rounded-xl border p-5 space-y-3",
        isAuthentic && "bg-green-500/5 border-green-500/30",
        isSuspicious && "bg-yellow-500/5 border-yellow-500/30",
        isFake && "bg-red-500/5 border-red-500/30"
      )}
    >
      <div className="flex items-center gap-2 font-semibold">
        {isAuthentic && <><CheckCircle2 className="h-5 w-5 text-green-600" /><span className="text-green-700 dark:text-green-400">AI Result: Verified Authentic</span></>}
        {isSuspicious && <><AlertTriangle className="h-5 w-5 text-yellow-600" /><span className="text-yellow-700 dark:text-yellow-400">AI Result: Suspicious</span></>}
        {isFake && <><XCircle className="h-5 w-5 text-red-600" /><span className="text-red-700 dark:text-red-400">AI Result: Fake Detected</span></>}
        <span className="ml-auto text-xs font-normal text-muted-foreground">
          Score: {Math.round(result.fakeScore * 100)}%
        </span>
      </div>
      {result.fakeReasons && result.fakeReasons.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Signals detected</p>
          <div className="flex flex-wrap gap-2">
            {result.fakeReasons.map((r) => (
              <span key={r} className="text-xs bg-muted px-2 py-1 rounded-md">{r}</span>
            ))}
          </div>
        </div>
      )}
      {isAuthentic && (
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <Info className="h-3.5 w-3.5 shrink-0" />
          No suspicious signals found. Your review looks authentic.
        </p>
      )}
    </div>
  );
}

export default function ProductDetail() {
  const { productId: idStr } = useParams();
  const productId = Number(idStr);
  const { sessionId } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [authorName, setAuthorName] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [lastDetection, setLastDetection] = useState<DetectionResult | null>(null);

  const { data: product, isLoading: productLoading } = useGetProduct(productId, {
    query: { enabled: !!productId },
  });
  const { data: similarProducts, isLoading: similarLoading } = useGetSimilarProducts(
    { productId, limit: 4 },
    { query: { enabled: !!productId } }
  );
  const { data: reviewSummary, isLoading: summaryLoading } = useGetReviewSummary(productId, {
    query: { enabled: !!productId },
  });
  const { data: reviews, isLoading: reviewsLoading } = useListProductReviews(productId, {
    query: { enabled: !!productId },
  });

  const addToCart = useAddToCart();
  const createReview = useCreateReview();

  const handleAddToCart = () => {
    if (!sessionId || !product) return;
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

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || rating === 0 || !comment.trim()) {
      toast({
        title: "Incomplete review",
        description: "Please fill in your name, a star rating, and a comment.",
        variant: "destructive",
      });
      return;
    }

    createReview.mutate(
      {
        productId,
        data: { authorName: authorName.trim(), rating, comment: comment.trim(), sessionId: sessionId ?? undefined },
      },
      {
        onSuccess: (review) => {
          setLastDetection({
            fakeScore: review.fakeScore,
            fakeReasons: review.fakeReasons ?? [],
            authorName: review.authorName,
            rating: review.rating,
            comment: review.comment,
          });
          setAuthorName("");
          setRating(0);
          setComment("");
          queryClient.invalidateQueries({ queryKey: [`/products/${productId}/reviews`] });
          queryClient.invalidateQueries({ queryKey: [`/analytics/review-summary/${productId}`] });
          queryClient.invalidateQueries({ queryKey: [`/products/${productId}/reviews`] });
          queryClient.invalidateQueries({ queryKey: ["/analytics/review-summary", productId] });
          toast({ title: "Review submitted!", description: "Your review has been analyzed by AI." });
        },
        onError: () => {
          toast({ title: "Error", description: "Could not submit your review. Please try again.", variant: "destructive" });
        },
      }
    );
  };

  if (productLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
          <Skeleton className="aspect-square rounded-2xl" />
          <div className="space-y-6">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-6 w-1/4" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-12 w-1/2" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) return <div className="container mx-auto px-4 py-8">Product not found</div>;

  const trustScore = reviewSummary?.trustScore ?? 0;
  const trustColor = trustScore > 75 ? "bg-green-500" : trustScore > 50 ? "bg-yellow-500" : "bg-red-500";

  return (
    <div className="container mx-auto px-4 py-8 flex flex-col gap-16">
      <Link
        href="/products"
        className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-4 w-fit"
      >
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Products
      </Link>

      {/* Product Hero */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-12">
        <div className="bg-card border rounded-2xl overflow-hidden aspect-square flex items-center justify-center p-8">
          <img src={product.imageUrl} alt={product.name} className="object-contain w-full h-full" />
        </div>

        <div className="flex flex-col gap-6">
          <div>
            <Badge variant="secondary" className="mb-3 uppercase tracking-wider">{product.category}</Badge>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">{product.name}</h1>
            <div className="flex items-center gap-4">
              <StarRating rating={product.rating} count={product.reviewCount} size={20} />
            </div>
          </div>

          <div className="flex items-baseline gap-4">
            <span className="text-4xl font-bold text-primary">{formatCurrency(product.price)}</span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-xl text-muted-foreground line-through">{formatCurrency(product.originalPrice)}</span>
            )}
          </div>

          <p className="text-lg text-muted-foreground leading-relaxed">{product.description}</p>

          {product.tags && product.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {product.tags.map((tag) => (
                <Badge key={tag} variant="outline">{tag}</Badge>
              ))}
            </div>
          )}

          <div className="pt-6 border-t flex flex-col gap-4">
            <Button
              size="lg"
              className="w-full md:w-1/2 gap-2 text-lg h-14"
              onClick={handleAddToCart}
              disabled={addToCart.isPending}
            >
              <ShoppingCart className="h-5 w-5" />
              {addToCart.isPending ? "Adding..." : "Add to Cart"}
            </Button>
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-green-500" />
              Secure checkout & money back guarantee
            </p>
          </div>
        </div>
      </section>

      {/* Trust + Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-12 border-t pt-16">
        {/* Left: Trust Score */}
        <div className="lg:col-span-1 space-y-6">
          <h2 className="text-2xl font-bold">Review Authenticity</h2>
          {!summaryLoading && reviewSummary ? (
            <div className="bg-card border rounded-xl p-6 space-y-6">
              <div>
                <div className="flex justify-between items-end mb-2">
                  <span className="font-semibold text-lg">AI Trust Score</span>
                  <span className="font-bold text-2xl">{reviewSummary.trustScore}%</span>
                </div>
                <Progress value={reviewSummary.trustScore} className="h-3" indicatorClassName={trustColor} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-green-500/10 border border-green-500/20 p-4 rounded-lg text-center">
                  <span className="block text-2xl font-bold text-green-600">{reviewSummary.authenticReviews}</span>
                  <span className="text-xs text-muted-foreground uppercase font-semibold">Verified</span>
                </div>
                <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-lg text-center">
                  <span className="block text-2xl font-bold text-red-600">{reviewSummary.suspiciousReviews}</span>
                  <span className="text-xs text-muted-foreground uppercase font-semibold">Suspicious</span>
                </div>
              </div>
            </div>
          ) : (
            <Skeleton className="h-48 w-full rounded-xl" />
          )}

          {/* Write a Review */}
          <div className="bg-card border rounded-xl p-6 space-y-5">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Star className="h-5 w-5 text-amber-400 fill-amber-400" />
              Write a Review
            </h3>
            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="authorName">Your Name</Label>
                <Input
                  id="authorName"
                  placeholder="e.g. Alex Johnson"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  maxLength={80}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Rating</Label>
                <StarPicker value={rating} onChange={setRating} />
                {rating > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {["", "Poor", "Fair", "Good", "Very Good", "Excellent"][rating]}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="comment">Review</Label>
                <Textarea
                  id="comment"
                  placeholder="Share your honest experience with this product..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={4}
                  maxLength={1000}
                />
                <p className="text-xs text-muted-foreground text-right">{comment.length}/1000</p>
              </div>

              <Button
                type="submit"
                className="w-full gap-2"
                disabled={createReview.isPending}
              >
                <Send className="h-4 w-4" />
                {createReview.isPending ? "Analyzing..." : "Submit & Analyze"}
              </Button>
            </form>

            {/* Detection Result */}
            {lastDetection && (
              <DetectionBadge result={lastDetection} />
            )}
          </div>
        </div>

        {/* Right: Reviews List */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-2xl font-bold">Customer Reviews</h2>
          {reviewsLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          ) : reviews && reviews.length > 0 ? (
            <div className="space-y-6">
              {reviews.map((review: Review) => {
                const isAuthentic = review.fakeScore < 0.4;
                const isSuspicious = review.fakeScore >= 0.4 && review.fakeScore <= 0.7;
                const isFake = review.fakeScore > 0.7;

                return (
                  <div key={review.id} className="bg-card border rounded-xl p-6" data-testid={`review-${review.id}`}>
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold">{review.authorName}</span>
                          <span className="text-muted-foreground text-sm">• {formatDate(review.createdAt)}</span>
                        </div>
                        <StarRating rating={review.rating} />
                      </div>
                      {isAuthentic && (
                        <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 shrink-0">
                          <ShieldCheck className="h-3 w-3 mr-1" /> Verified Authentic
                        </Badge>
                      )}
                      {isSuspicious && (
                        <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20 shrink-0">
                          <AlertTriangle className="h-3 w-3 mr-1" /> Suspicious
                        </Badge>
                      )}
                      {isFake && (
                        <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20 shrink-0">
                          <ShieldAlert className="h-3 w-3 mr-1" /> Fake Detected
                        </Badge>
                      )}
                    </div>

                    <p className="text-foreground">{review.comment}</p>

                    {(isSuspicious || isFake) && review.fakeReasons && review.fakeReasons.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {review.fakeReasons.map((reason) => (
                          <span key={reason} className="text-xs bg-muted text-muted-foreground px-2 py-1 rounded-md">
                            {reason}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-16 bg-muted/20 rounded-xl border border-dashed">
              <Star className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="font-semibold mb-1">No reviews yet</p>
              <p className="text-sm text-muted-foreground">Be the first to review this product!</p>
            </div>
          )}
        </div>
      </section>

      {/* Similar Products */}
      {similarProducts && similarProducts.length > 0 && (
        <section className="border-t pt-16">
          <h2 className="text-2xl font-bold mb-8">You Might Also Like</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {similarLoading
              ? Array(4).fill(0).map((_, i) => <Skeleton key={i} className="aspect-square w-full rounded-xl" />)
              : similarProducts.map((prod) => <ProductCard key={prod.id} product={prod} />)}
          </div>
        </section>
      )}
    </div>
  );
}
