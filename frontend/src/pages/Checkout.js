import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Checkout = () => {
  const { token } = useAuth();
  const { cart, clearCart } = useCart();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    billing_name: '',
    billing_email: '',
    billing_address: '',
    billing_city: '',
    billing_zip: ''
  });
  const [loading, setLoading] = useState(false);

  const total = cart.reduce((sum, item) => sum + (item.games?.price || 0) * item.quantity, 0);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/orders`, {
        ...formData,
        total_price: total
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      clearCart();
      toast.success('Order placed successfully!');
      navigate('/success');
    } catch (error) {
      toast.error('Failed to place order');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] pt-24 pb-20 px-6">
      <div className="container mx-auto max-w-4xl">
        <h1 className="text-5xl md:text-7xl font-bold tracking-tighter uppercase mb-12" style={{ fontFamily: 'Rajdhani, sans-serif' }} data-testid="checkout-page-title">
          <span className="text-[#B50000]">Checkout</span>
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit} className="bg-[#1a1a1a] border border-white/10 rounded-xl p-8" data-testid="checkout-form">
              <h2 className="text-2xl font-bold mb-6">Billing Information</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Full Name</label>
                  <input
                    type="text"
                    name="billing_name"
                    value={formData.billing_name}
                    onChange={handleChange}
                    required
                    className="w-full bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-gray-600 focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
                    data-testid="billing-name-input"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Email</label>
                  <input
                    type="email"
                    name="billing_email"
                    value={formData.billing_email}
                    onChange={handleChange}
                    required
                    className="w-full bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-gray-600 focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
                    data-testid="billing-email-input"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Address</label>
                  <textarea
                    name="billing_address"
                    value={formData.billing_address}
                    onChange={handleChange}
                    required
                    rows={3}
                    className="w-full bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-gray-600 focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
                    data-testid="billing-address-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">City</label>
                    <input
                      type="text"
                      name="billing_city"
                      value={formData.billing_city}
                      onChange={handleChange}
                      required
                      className="w-full bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-gray-600 focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
                      data-testid="billing-city-input"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">ZIP Code</label>
                    <input
                      type="text"
                      name="billing_zip"
                      value={formData.billing_zip}
                      onChange={handleChange}
                      required
                      className="w-full bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-gray-600 focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
                      data-testid="billing-zip-input"
                    />
                  </div>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-8 bg-[#B50000] hover:bg-[#FF0000] disabled:opacity-50 text-white rounded-full py-4 font-bold text-lg tracking-wide transition-all duration-300 hover:shadow-[0_0_30px_rgba(255,0,0,0.6)]"
                data-testid="pay-now-button"
              >
                {loading ? 'Processing...' : 'Pay Now (Mock)'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-1">
            <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-6 sticky top-24" data-testid="order-summary">
              <h2 className="text-2xl font-bold mb-6">Order Summary</h2>
              <div className="space-y-3 mb-6">
                {cart.map(item => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span className="text-gray-400">{item.games?.title} x {item.quantity}</span>
                    <span className="text-white">₹{(item.games?.price || 0) * item.quantity}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-white/10 pt-4 flex justify-between text-xl font-bold">
                <span>Total</span>
                <span className="text-[#B50000]" data-testid="checkout-total">₹{total}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;