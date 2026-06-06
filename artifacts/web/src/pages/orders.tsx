import { Link } from "wouter";
import { useListOrders } from "@workspace/api-client-react";
import { useSession } from "@/hooks/use-session";
import { formatCurrency, formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Package, ChevronRight } from "lucide-react";

export default function Orders() {
  const { sessionId } = useSession();
  
  const { data: orders, isLoading } = useListOrders({
    query: {
      enabled: !!sessionId,
      queryKey: ["orders", sessionId],
    },
    request: {
      headers: sessionId ? { 'x-session-id': sessionId } : undefined
    }
  });

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'delivered': return 'bg-green-500/10 text-green-600 border-green-500/20';
      case 'shipped': return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
      case 'cancelled': return 'bg-red-500/10 text-red-600 border-red-500/20';
      default: return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20';
    }
  };

  if (isLoading) {
    return <div className="container mx-auto px-4 py-8">Loading orders...</div>;
  }

  if (!orders || orders.length === 0) {
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <div className="mx-auto w-24 h-24 bg-muted rounded-full flex items-center justify-center mb-6">
          <Package className="w-12 h-12 text-muted-foreground" />
        </div>
        <h2 className="text-2xl font-bold mb-4">No orders yet</h2>
        <p className="text-muted-foreground mb-8">When you place an order, it will appear here.</p>
        <Link href="/products" className="text-primary font-medium hover:underline">Start Shopping</Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <h1 className="text-3xl font-bold mb-8">Order History</h1>
      
      <div className="space-y-4">
        {orders.map((order) => (
          <Link key={order.id} href={`/orders/${order.id}`} className="block group">
            <div className="bg-card border rounded-xl p-6 transition-all hover:border-primary/40 hover:shadow-md">
              <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center mb-4 pb-4 border-b">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Order Placed</p>
                  <p className="font-semibold">{formatDate(order.createdAt)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Total Amount</p>
                  <p className="font-semibold">{formatCurrency(order.total)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Order #</p>
                  <p className="font-semibold">{order.id}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={`capitalize ${getStatusColor(order.status)}`}>
                    {order.status}
                  </Badge>
                  <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
              </div>
              
              <div className="flex items-center gap-4 overflow-hidden">
                {order.items.slice(0, 5).map((item) => (
                  <div key={item.id} className="w-16 h-16 bg-muted/50 rounded-lg p-2 flex-shrink-0">
                    <img src={item.product.imageUrl} alt={item.product.name} className="w-full h-full object-contain mix-blend-multiply" />
                  </div>
                ))}
                {order.items.length > 5 && (
                  <div className="w-16 h-16 bg-muted rounded-lg flex items-center justify-center text-sm font-medium text-muted-foreground">
                    +{order.items.length - 5}
                  </div>
                )}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
