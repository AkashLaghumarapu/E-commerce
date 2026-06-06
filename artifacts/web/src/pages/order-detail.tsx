import { useParams, Link } from "wouter";
import { useGetOrder } from "@workspace/api-client-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Package, Truck, CheckCircle2, Clock } from "lucide-react";

export default function OrderDetail() {
  const { orderId } = useParams();
  
  const { data: order, isLoading } = useGetOrder(Number(orderId), {
    query: {
      enabled: !!orderId,
      queryKey: ["order", orderId]
    }
  });

  if (isLoading) return <div className="container mx-auto px-4 py-8">Loading...</div>;
  if (!order) return <div className="container mx-auto px-4 py-8">Order not found</div>;

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'delivered': return 'bg-green-500/10 text-green-600 border-green-500/20';
      case 'shipped': return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
      case 'cancelled': return 'bg-red-500/10 text-red-600 border-red-500/20';
      default: return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20';
    }
  };

  const timeline = [
    { status: 'pending', icon: Clock, label: 'Order Placed' },
    { status: 'confirmed', icon: CheckCircle2, label: 'Confirmed' },
    { status: 'shipped', icon: Truck, label: 'Shipped' },
    { status: 'delivered', icon: Package, label: 'Delivered' },
  ];

  const currentStatusIndex = timeline.findIndex(t => t.status === order.status);

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Link href="/orders" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-6">
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Orders
      </Link>
      
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold">Order #{order.id}</h1>
          <p className="text-muted-foreground mt-1">Placed on {formatDate(order.createdAt)}</p>
        </div>
        <Badge variant="outline" className={`capitalize text-sm px-3 py-1 ${getStatusColor(order.status)}`}>
          {order.status}
        </Badge>
      </div>

      {order.status !== 'cancelled' && (
        <div className="bg-card border rounded-xl p-8 mb-8 relative overflow-hidden">
          <div className="flex justify-between items-center relative z-10">
            {timeline.map((step, index) => {
              const Icon = step.icon;
              const isActive = currentStatusIndex >= index;
              const isCurrent = currentStatusIndex === index;
              
              return (
                <div key={step.status} className="flex flex-col items-center gap-3 relative z-10 w-24">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-colors ${
                    isActive ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-muted-foreground border-muted'
                  } ${isCurrent ? 'ring-4 ring-primary/20' : ''}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className={`text-sm font-medium text-center ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
          {/* Progress Line */}
          <div className="absolute top-14 left-[10%] right-[10%] h-1 bg-muted -z-0">
            <div 
              className="h-full bg-primary transition-all duration-500" 
              style={{ width: `${(Math.max(0, currentStatusIndex) / (timeline.length - 1)) * 100}%` }} 
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-card border rounded-xl p-6">
            <h2 className="text-lg font-bold mb-4">Items in Order</h2>
            <div className="space-y-4">
              {order.items.map((item) => (
                <div key={item.id} className="flex gap-4 pb-4 border-b last:border-0 last:pb-0">
                  <div className="w-20 h-20 bg-muted/50 rounded-lg p-2">
                    <img src={item.product.imageUrl} alt={item.product.name} className="w-full h-full object-contain mix-blend-multiply" />
                  </div>
                  <div className="flex-1">
                    <Link href={`/products/${item.product.id}`} className="font-semibold hover:text-primary line-clamp-1">
                      {item.product.name}
                    </Link>
                    <p className="text-muted-foreground text-sm mt-1">Qty: {item.quantity}</p>
                    <p className="font-bold mt-2">{formatCurrency(item.unitPrice)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-card border rounded-xl p-6">
            <h2 className="text-lg font-bold mb-4">Summary</h2>
            <div className="space-y-2 text-sm text-muted-foreground">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="text-green-600">Free</span>
              </div>
              <div className="border-t pt-2 mt-2 flex justify-between font-bold text-foreground text-base">
                <span>Total</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
            </div>
          </div>

          <div className="bg-card border rounded-xl p-6">
            <h2 className="text-lg font-bold mb-4">Shipping Information</h2>
            <div className="space-y-4 text-sm">
              <div>
                <p className="font-medium text-foreground mb-1">Address</p>
                <p className="text-muted-foreground whitespace-pre-line">{order.shippingAddress}</p>
              </div>
              <div>
                <p className="font-medium text-foreground mb-1">Payment Method</p>
                <p className="text-muted-foreground capitalize">{(order.paymentMethod || 'Unknown').replace('_', ' ')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
