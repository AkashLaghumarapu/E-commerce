import { Link } from "wouter";
import { ShoppingCart, Search, Menu, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetCart } from "@workspace/api-client-react";
import { useSession } from "@/hooks/use-session";

export function Header() {
  const { sessionId } = useSession();
  const { data: cart } = useGetCart({
    query: {
      enabled: !!sessionId,
      queryKey: ["cart", sessionId],
    },
    request: {
      headers: sessionId ? { 'x-session-id': sessionId } : undefined
    }
  });

  const itemCount = cart?.itemCount || 0;

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" className="md:hidden">
            <Menu className="h-5 w-5" />
          </Button>
          <Link href="/" className="flex items-center gap-2">
            <div className="bg-primary text-primary-foreground rounded-lg p-1.5">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <span className="font-bold text-lg hidden sm:inline-block tracking-tight text-primary">NexusCommerce</span>
          </Link>
        </div>

        <div className="flex-1 max-w-xl hidden md:flex items-center gap-2">
          <div className="relative w-full">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search products, categories..."
              className="w-full pl-9 bg-muted/50 border-transparent focus-visible:bg-background"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" className="hidden sm:flex" asChild>
            <Link href="/products">Shop</Link>
          </Button>
          <Button variant="ghost" size="icon" asChild>
            <Link href="/admin">
              <User className="h-5 w-5" />
            </Link>
          </Button>
          <Button variant="outline" size="icon" className="relative" asChild>
            <Link href="/cart" data-testid="link-cart">
              <ShoppingCart className="h-5 w-5" />
              {itemCount > 0 && (
                <span className="absolute -top-2 -right-2 bg-primary text-primary-foreground text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center animate-in zoom-in">
                  {itemCount}
                </span>
              )}
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
