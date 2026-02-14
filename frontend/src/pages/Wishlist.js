import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Wishlist = () => {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [wishlist, setWishlist] = useState([]);

  useEffect(() => {
    if (token) {
      fetchWishlist();
    }
  }, [token]);

  const fetchWishlist = async () => {
    try {
      const res = await axios.get(`${API}/wishlist`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setWishlist(res.data);
    } catch (error) {
      console.error('Error fetching wishlist:', error);
    }
  };

  const handleRemove = async (gameId) => {
    try {
      await axios.delete(`${API}/wishlist/${gameId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Removed from wishlist');
      fetchWishlist();
    } catch (error) {
      toast.error('Failed to remove item');
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] pt-24 pb-20 px-6">
      <div className="container mx-auto">
        <h1 className="text-5xl md:text-7xl font-bold tracking-tighter uppercase mb-12" style={{ fontFamily: 'Rajdhani, sans-serif' }} data-testid="wishlist-page-title">
          My <span className="text-[#B50000]">Wishlist</span>
        </h1>

        {wishlist.length === 0 ? (
          <div className="text-center py-20" data-testid="empty-wishlist">
            <p className="text-gray-400 text-xl mb-6">Your wishlist is empty</p>
            <button
              onClick={() => navigate('/games')}
              className="bg-[#B50000] hover:bg-[#FF0000] text-white rounded-full px-8 py-3 font-bold transition-all"
              data-testid="browse-games-button"
            >
              Browse Games
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" data-testid="wishlist-grid">
            {wishlist.map(item => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="group relative bg-[#1a1a1a] rounded-xl overflow-hidden border border-white/5 hover:border-[#FF0000]/50 transition-all duration-300"
                data-testid={`wishlist-item-${item.id}`}
              >
                <div className="aspect-[3/4] overflow-hidden cursor-pointer" onClick={() => navigate(`/games/${item.games?.id}`)}>
                  <img
                    src={item.games?.image_url}
                    alt={item.games?.title}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                </div>
                <div className="p-4">
                  <h3 className="text-white font-semibold text-lg mb-2 line-clamp-1">{item.games?.title}</h3>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold text-white">₹{item.games?.price}</span>
                    <button
                      onClick={() => handleRemove(item.games?.id)}
                      className="text-gray-400 hover:text-[#B50000] transition-colors"
                      data-testid={`remove-wishlist-${item.id}`}
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Wishlist;