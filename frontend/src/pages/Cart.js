import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Trash2, Plus, Minus } from 'lucide-react';
import { toast } from 'sonner';

const Cart = () => {
  const { user } = useAuth();
  const { cart, updateCartItem, removeFromCart } = useCart();
  const navigate = useNavigate();

  const total = cart.reduce((sum, item) => sum + (item.games?.price || 0) * item.quantity, 0);

  const handleQuantityChange = async (cartId, newQuantity) => {
    if (newQuantity < 1) return;
    try {
      await updateCartItem(cartId, newQuantity);
    } catch (error) {
      toast.error('Failed to update quantity');
    }
  };

  const handleRemove = async (cartId) => {
    try {
      await removeFromCart(cartId);
      toast.success('Item removed from cart');
    } catch (error) {
      toast.error('Failed to remove item');
    }
  };

  const handleCheckout = () => {
    if (!user) {
      toast.error('Please login to checkout');
      navigate('/login');
      return;
    }
    navigate('/checkout');
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] pt-24 pb-20 px-6">
      <div className="container mx-auto max-w-5xl">
        <h1 className="text-5xl md:text-7xl font-bold tracking-tighter uppercase mb-12" style={{ fontFamily: 'Rajdhani, sans-serif' }} data-testid="cart-page-title">
          Shopping <span className="text-[#B50000]">Cart</span>
        </h1>

        {cart.length === 0 ? (
          <div className="text-center py-20" data-testid="empty-cart">
            <p className="text-gray-400 text-xl mb-6">Your cart is empty</p>
            <button
              onClick={() => navigate('/games')}
              className="bg-[#B50000] hover:bg-[#FF0000] text-white rounded-full px-8 py-3 font-bold transition-all"
              data-testid="browse-games-from-cart-button"
            >
              Browse Games
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4" data-testid="cart-items">
              {cart.map(item => (
                <div key={item.id} className="bg-[#1a1a1a] border border-white/10 rounded-xl p-6 flex gap-6" data-testid={`cart-item-${item.id}`}>
                  <img src={item.games?.image_url} alt={item.games?.title} className="w-24 h-32 object-cover rounded-lg" />
                  <div className="flex-1">
                    <h3 className="text-xl font-semibold mb-2" data-testid={`cart-item-title-${item.id}`}>{item.games?.title}</h3>
                    <p className="text-2xl font-bold text-[#B50000] mb-4" data-testid={`cart-item-price-${item.id}`}>₹{item.games?.price}</p>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-3 bg-[#141414] rounded-lg px-4 py-2">
                        <button onClick={() => handleQuantityChange(item.id, item.quantity - 1)} className="text-gray-400 hover:text-white" data-testid={`decrease-quantity-${item.id}`}>
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-white font-semibold w-8 text-center" data-testid={`cart-item-quantity-${item.id}`}>{item.quantity}</span>
                        <button onClick={() => handleQuantityChange(item.id, item.quantity + 1)} className="text-gray-400 hover:text-white" data-testid={`increase-quantity-${item.id}`}>
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <button onClick={() => handleRemove(item.id)} className="text-gray-400 hover:text-[#B50000] transition-colors" data-testid={`remove-item-${item.id}`}>
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-1">
              <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-6 sticky top-24" data-testid="cart-summary">
                <h2 className="text-2xl font-bold mb-6">Order Summary</h2>
                <div className="space-y-3 mb-6">
                  <div className="flex justify-between text-gray-400">
                    <span>Subtotal</span>
                    <span data-testid="cart-subtotal">₹{total}</span>
                  </div>
                  <div className="flex justify-between text-gray-400">
                    <span>Tax</span>
                    <span>Included</span>
                  </div>
                  <div className="border-t border-white/10 pt-3 flex justify-between text-xl font-bold">
                    <span>Total</span>
                    <span className="text-[#B50000]" data-testid="cart-total">₹{total}</span>
                  </div>
                </div>
                <button
                  onClick={handleCheckout}
                  className="w-full bg-[#B50000] hover:bg-[#FF0000] text-white rounded-full py-4 font-bold text-lg tracking-wide transition-all duration-300 hover:shadow-[0_0_30px_rgba(255,0,0,0.6)]"
                  data-testid="proceed-to-checkout-button"
                >
                  Proceed to Checkout
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Cart;