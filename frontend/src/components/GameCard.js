import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, ShoppingCart } from 'lucide-react';
import { motion } from 'framer-motion';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';

export const GameCard = ({ game }) => {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();

  const handleAddToCart = async (e) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Please login to add items to cart');
      navigate('/login');
      return;
    }
    try {
      await addToCart(game.id);
      toast.success('Added to cart!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add to cart');
    }
  };

  return (
    <motion.div
      whileHover={{ y: -8, boxShadow: '0 0 30px rgba(181, 0, 0, 0.3)' }}
      className="group relative bg-[#1a1a1a] rounded-xl overflow-hidden border border-white/5 hover:border-[#FF0000]/50 transition-all duration-300 cursor-pointer"
      onClick={() => navigate(`/games/${game.id}`)}
      data-testid={`game-card-${game.id}`}
    >
      <div className="aspect-[3/4] overflow-hidden">
        <img
          src={game.image_url}
          alt={game.title}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
        />
      </div>
      <div className="p-4">
        <h3 className="text-white font-semibold text-lg mb-2 line-clamp-1" data-testid={`game-title-${game.id}`}>{game.title}</h3>
        <p className="text-xs text-[#B50000] uppercase tracking-wider mb-3">{game.categories?.name || 'Action'}</p>
        <div className="flex items-center mb-3">
          {[...Array(5)].map((_, i) => (
            <Star key={i} className={`w-4 h-4 ${i < Math.floor(game.rating) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-600'}`} />
          ))}
          <span className="ml-2 text-sm text-gray-400">{game.rating}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-2xl font-bold text-white" data-testid={`game-price-${game.id}`}>₹{game.price}</span>
          <button
            onClick={handleAddToCart}
            className="bg-[#B50000] hover:bg-[#FF0000] text-white rounded-full p-2 transition-all duration-300 hover:shadow-[0_0_20px_rgba(255,0,0,0.5)] hover:scale-110"
            data-testid={`add-to-cart-button-${game.id}`}
          >
            <ShoppingCart className="w-5 h-5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};