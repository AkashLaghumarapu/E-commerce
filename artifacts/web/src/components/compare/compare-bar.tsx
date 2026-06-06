import { Link } from "wouter";
import { X, GitCompareArrows } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCompare } from "@/context/compare-context";
import { formatCurrency } from "@/lib/format";
import { AnimatePresence, motion } from "framer-motion";

export function CompareBar() {
  const { compareList, removeFromCompare, clearCompare } = useCompare();

  return (
    <AnimatePresence>
      {compareList.length > 0 && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="fixed bottom-0 left-0 right-0 z-50 bg-background border-t shadow-2xl"
        >
          <div className="container mx-auto px-4 py-3">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-primary font-semibold shrink-0">
                <GitCompareArrows className="h-5 w-5" />
                <span className="hidden sm:inline">Compare</span>
                <span className="bg-primary text-primary-foreground rounded-full text-xs w-5 h-5 flex items-center justify-center font-bold">
                  {compareList.length}
                </span>
              </div>

              <div className="flex-1 flex items-center gap-3 overflow-x-auto">
                {compareList.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center gap-2 bg-muted/60 rounded-lg px-3 py-1.5 shrink-0"
                  >
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-8 h-8 rounded object-cover"
                    />
                    <div className="hidden sm:block">
                      <p className="text-xs font-medium line-clamp-1 max-w-[120px]">{product.name}</p>
                      <p className="text-xs text-muted-foreground">{formatCurrency(product.price)}</p>
                    </div>
                    <button
                      onClick={() => removeFromCompare(product.id)}
                      className="ml-1 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {Array.from({ length: 3 - compareList.length }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="flex items-center justify-center w-28 h-11 rounded-lg border-2 border-dashed border-muted-foreground/20 shrink-0"
                  >
                    <span className="text-xs text-muted-foreground">+ Add</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearCompare}
                  className="text-muted-foreground"
                >
                  Clear
                </Button>
                <Link href="/compare">
                  <Button size="sm" disabled={compareList.length < 2}>
                    Compare Now
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
