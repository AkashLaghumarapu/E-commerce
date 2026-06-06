import { Star, StarHalf } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  rating: number;
  count?: number;
  className?: string;
  size?: number;
}

export function StarRating({ rating, count, className, size = 16 }: StarRatingProps) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  const emptyStars = Math.max(0, 5 - fullStars - (hasHalfStar ? 1 : 0));

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <div className="flex text-amber-500">
        {[...Array(fullStars)].map((_, i) => (
          <Star key={`full-${i}`} fill="currentColor" size={size} />
        ))}
        {hasHalfStar && <StarHalf key="half" fill="currentColor" size={size} />}
        {[...Array(emptyStars)].map((_, i) => (
          <Star key={`empty-${i}`} className="text-muted/40" size={size} />
        ))}
      </div>
      {count !== undefined && (
        <span className="text-xs text-muted-foreground font-medium">({count})</span>
      )}
    </div>
  );
}
