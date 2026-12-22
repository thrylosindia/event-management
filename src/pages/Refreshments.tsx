import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Plus, Minus, ShoppingCart, Info, X, Sparkles, ArrowRight } from "lucide-react";
import LaserFlow from "@/components/LaserFlow";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface Refreshment {
  id: string;
  name: string;
  description: string;
  price: number;
  image_url: string;
  category: string;
  details: string[];
  quantity_info: string;
}

interface CartItem extends Refreshment {
  quantity: number;
}

const Refreshments = () => {
  const navigate = useNavigate();
  const [refreshments, setRefreshments] = useState<Refreshment[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [flippedCard, setFlippedCard] = useState<string | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    fetchRefreshments();

    const channel = supabase
      .channel('refreshments-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'refreshments' }, () => {
        fetchRefreshments();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchRefreshments = async () => {
    const { data, error } = await supabase
      .from('refreshments')
      .select('*')
      .order('display_order', { ascending: true });
    
    if (error) {
      toast.error("Failed to load refreshments");
      return;
    }
    setRefreshments((data || []).map(item => ({ ...item, details: Array.isArray(item.details) ? item.details as string[] : [] })));
  };

  const addToCart = (item: Refreshment) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    // Force new toast each time by dismissing any existing ones first
    toast.dismiss();
    setTimeout(() => {
      toast.success(`${item.name} added to cart`);
    }, 50);
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => {
      const updated = prev.map(item => {
        if (item.id === id) {
          const newQuantity = Math.max(0, item.quantity + delta);
          return { ...item, quantity: newQuantity };
        }
        return item;
      }).filter(item => item.quantity > 0);
      return updated;
    });
  };

  const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }
    navigate('/checkout', { state: { cart, totalAmount } });
  };

  const categories = [...new Set(refreshments.map(r => r.category))];

  return (
    <div className="min-h-screen py-20 px-4 relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none" style={{ mixBlendMode: 'screen', opacity: 0.95, zIndex: 0 }}>
        <LaserFlow
          color="#4eb8ff"
          wispDensity={3.5}
          wispIntensity={10}
          wispSpeed={25}
          flowSpeed={0.6}
          verticalSizing={2.2}
          horizontalSizing={0.8}
          flowStrength={0.9}
          fogIntensity={0.95}
          fogScale={1.0}
          horizontalBeamOffset={0.22}
          verticalBeamOffset={0.0}
        />
      </div>

      <div className="container mx-auto relative z-10">
        <motion.h1 
          className="text-4xl md:text-6xl font-bold text-center mb-12 glow-text-primary"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          Refreshments
        </motion.h1>

        {categories.map((category, idx) => (
          <div key={category} className="mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-6 text-primary">{category}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {refreshments.filter(r => r.category === category).map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="relative h-[400px]"
                  style={{ perspective: '1000px' }}
                >
                  <motion.div
                    className="relative w-full h-full"
                    animate={{ rotateY: flippedCard === item.id ? 180 : 0 }}
                    transition={{ duration: 0.6 }}
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    {/* Front of card */}
                    <Card 
                      className="absolute w-full h-full bg-card/50 backdrop-blur-sm border-primary/30"
                      style={{ backfaceVisibility: 'hidden' }}
                    >
                      <CardHeader className="p-0">
                        <img 
                          src={item.image_url} 
                          alt={item.name}
                          className="w-full h-48 object-cover rounded-t-lg"
                        />
                      </CardHeader>
                      <CardContent className="p-4">
                        <h3 className="font-bold text-lg mb-2">{item.name}</h3>
                        <p className="text-sm text-muted-foreground mb-2 line-clamp-2">{item.description}</p>
                        <p className="text-xl font-bold text-primary">₹{item.price}</p>
                      </CardContent>
                      <CardFooter className="p-4 pt-0 flex gap-2">
                        {cart.find(i => i.id === item.id) ? (
                          <div className="flex-1 flex items-center gap-1 bg-muted/50 rounded-lg p-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 rounded-md hover:bg-primary/20"
                              onClick={() => updateQuantity(item.id, -1)}
                            >
                              <Minus className="w-4 h-4" />
                            </Button>
                            <span className="flex-1 text-center font-semibold">
                              {cart.find(i => i.id === item.id)?.quantity}
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 rounded-md hover:bg-primary/20"
                              onClick={() => updateQuantity(item.id, 1)}
                            >
                              <Plus className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <Button 
                            onClick={() => addToCart(item)}
                            className="flex-1"
                            variant="default"
                          >
                            <Plus className="w-4 h-4 mr-2" />
                            Add
                          </Button>
                        )}
                        <Button
                          onClick={() => setFlippedCard(item.id)}
                          variant="outline"
                          size="icon"
                        >
                          <Info className="w-4 h-4" />
                        </Button>
                      </CardFooter>
                    </Card>

                    {/* Back of card */}
                    <Card 
                      className="absolute w-full h-full bg-card/95 backdrop-blur-sm border-primary/30 overflow-y-auto"
                      style={{ 
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)'
                      }}
                    >
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-bold text-lg">{item.name}</h3>
                            <Badge variant="secondary" className="mt-2">{item.category}</Badge>
                          </div>
                          <Button
                            onClick={() => setFlippedCard(null)}
                            variant="ghost"
                            size="sm"
                          >
                            ✕
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <p className="text-sm text-muted-foreground">{item.description}</p>
                        <p className="text-xl font-bold text-primary">₹{item.price}</p>
                        {item.quantity_info && (
                          <div>
                            <p className="font-semibold text-sm mb-1">Quantity:</p>
                            <p className="text-sm text-muted-foreground">{item.quantity_info}</p>
                          </div>
                        )}
                        {item.details && item.details.length > 0 && (
                          <div>
                            <p className="font-semibold text-sm mb-2">Details:</p>
                            <ul className="list-disc list-inside text-sm space-y-1">
                              {item.details.map((detail, i) => (
                                <li key={i} className="text-muted-foreground">{detail}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </CardContent>
                      <CardFooter>
                        <Button 
                          onClick={() => {
                            addToCart(item);
                            setFlippedCard(null);
                          }}
                          className="w-full"
                          variant="default"
                        >
                          <Plus className="w-4 h-4 mr-2" />
                          Add to Cart
                        </Button>
                      </CardFooter>
                    </Card>
                  </motion.div>
                </motion.div>
              ))}
            </div>
          </div>
        ))}

        {/* Floating Cart Button */}
        <AnimatePresence>
          {cart.length > 0 && (
            <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
              <SheetTrigger asChild>
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  className="fixed bottom-8 right-8 z-50"
                >
                  <div className="relative">
                    <Button
                      size="lg"
                      className="rounded-full w-16 h-16 shadow-2xl relative overflow-visible group"
                      style={{
                        background: "linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary) / 0.8))",
                      }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent group-hover:translate-x-full transition-transform duration-1000 rounded-full" />
                      <ShoppingCart className="w-6 h-6 relative z-10" />
                    </Button>
                    <motion.div
                      key={cart.reduce((sum, item) => sum + item.quantity, 0)}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full min-w-[2rem] h-8 px-2 flex items-center justify-center text-base font-bold border-4 border-background shadow-2xl"
                      style={{
                        boxShadow: "0 4px 12px rgba(220, 38, 38, 0.8), 0 0 20px rgba(220, 38, 38, 0.4)"
                      }}
                    >
                      {cart.reduce((sum, item) => sum + item.quantity, 0)}
                    </motion.div>
                  </div>
                </motion.div>
              </SheetTrigger>
              
              <SheetContent 
                side="right" 
                className="w-full sm:max-w-lg p-0 overflow-hidden flex flex-col"
                style={{
                  background: "linear-gradient(180deg, hsl(var(--background)) 0%, hsl(var(--background) / 0.95) 100%)",
                }}
              >
                <SheetHeader className="px-6 pt-6 pb-4 border-b border-primary/20 bg-gradient-to-r from-primary/10 to-transparent">
                  <SheetTitle className="flex items-center gap-2 text-2xl">
                    <Sparkles className="w-6 h-6 text-primary animate-pulse" />
                    Your Cart
                    <Badge variant="secondary" className="ml-auto">
                      {cart.reduce((sum, item) => sum + item.quantity, 0)} items
                    </Badge>
                  </SheetTitle>
                </SheetHeader>

                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                  <AnimatePresence mode="popLayout">
                    {cart.map((item, index) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, x: 50 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -50 }}
                        transition={{ delay: index * 0.05 }}
                        className="group relative"
                      >
                        <Card className="overflow-hidden border-primary/20 hover:border-primary/40 transition-all duration-300 hover:shadow-lg hover:shadow-primary/20">
                          <div className="flex gap-4 p-4">
                            <div className="relative">
                              <img
                                src={item.image_url}
                                alt={item.name}
                                className="w-20 h-20 object-cover rounded-lg"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent rounded-lg" />
                            </div>
                            
                            <div className="flex-1 min-w-0">
                              <h4 className="font-bold text-base mb-1 truncate">{item.name}</h4>
                              <p className="text-sm text-muted-foreground mb-2">
                                ₹{item.price} × {item.quantity}
                              </p>
                              
                              <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1 bg-muted/50 rounded-full p-1">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 w-7 rounded-full hover:bg-primary/20"
                                    onClick={() => updateQuantity(item.id, -1)}
                                  >
                                    <Minus className="w-3 h-3" />
                                  </Button>
                                  <span className="px-3 text-sm font-semibold min-w-[2rem] text-center">
                                    {item.quantity}
                                  </span>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 w-7 rounded-full hover:bg-primary/20"
                                    onClick={() => updateQuantity(item.id, 1)}
                                  >
                                    <Plus className="w-3 h-3" />
                                  </Button>
                                </div>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 ml-auto text-destructive hover:bg-destructive/20"
                                  onClick={() => updateQuantity(item.id, -item.quantity)}
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                            
                            <div className="text-right">
                              <p className="text-lg font-bold text-primary">
                                ₹{(item.price * item.quantity).toFixed(0)}
                              </p>
                            </div>
                          </div>
                        </Card>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                <div className="px-6 pb-6 pt-4 border-t border-primary/20 space-y-4 bg-gradient-to-t from-background/95 to-transparent backdrop-blur-sm">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="font-semibold">₹{totalAmount.toFixed(0)}</span>
                    </div>
                    <Separator className="bg-primary/20" />
                    <div className="flex justify-between text-lg font-bold">
                      <span>Total</span>
                      <span className="text-primary text-2xl">₹{totalAmount.toFixed(0)}</span>
                    </div>
                  </div>
                  
                  <Button
                    size="lg"
                    onClick={handleCheckout}
                    className="w-full relative overflow-hidden group text-lg h-14"
                    style={{
                      background: "linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary) / 0.8))",
                    }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent group-hover:translate-x-full transition-transform duration-1000" />
                    <span className="relative z-10 flex items-center gap-2">
                      Proceed to Checkout
                      <ArrowRight className="w-5 h-5" />
                    </span>
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Refreshments;
