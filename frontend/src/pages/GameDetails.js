import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Star, ShoppingCart, Heart } from 'lucide-react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const GameDetails = () => {
  const { id } = useParams();
  const { user, token } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [game, setGame] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [inWishlist, setInWishlist] = useState(false);

  useEffect(() => {
    fetchGame();
    fetchReviews();
    if (user) checkWishlist();
  }, [id, user]);

  const fetchGame = async () => {
    const res = await axios.get(`${API}/games/${id}`);
    setGame(res.data);
  };

  const fetchReviews = async () => {
    const res = await axios.get(`${API}/reviews/${id}`);
    setReviews(res.data);
  };

  const checkWishlist = async () => {
    try {
      const res = await axios.get(`${API}/wishlist`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setInWishlist(res.data.some(item => item.game_id === parseInt(id)));
    } catch (error) {}
  };

  const handleAddToCart = async () => {
    if (!user) {
      toast.error('Please login to add items to cart');
      navigate('/login');
      return;
    }
    try {
      await addToCart(game.id);
      toast.success('Added to cart!');
    } catch (error) {
      toast.error('Failed to add to cart');
    }
  };

  const handleToggleWishlist = async () => {
    if (!user) {
      toast.error('Please login to add to wishlist');
      navigate('/login');
      return;
    }
    try {
      if (inWishlist) {
        await axios.delete(`${API}/wishlist/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setInWishlist(false);
        toast.success('Removed from wishlist');
      } else {
        await axios.post(`${API}/wishlist/${id}`, {}, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setInWishlist(true);
        toast.success('Added to wishlist!');
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed');
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error('Please login to submit a review');
      navigate('/login');
      return;
    }
    try {
      await axios.post(`${API}/reviews`, {
        game_id: parseInt(id),
        rating,
        comment
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Review submitted!');
      setComment('');
      setRating(5);
      fetchReviews();
    } catch (error) {
      toast.error('Failed to submit review');
    }
  };

  if (!game) return <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center"><div className="loading-spinner"></div></div>;

  return (
    <div className="min-h-screen bg-[#0f0f0f] pt-24 pb-20">
      {/* Hero Section with Game Image */}
      <div className="relative h-[60vh] overflow-hidden">
        <img src={game.image_url} alt={game.title} className="w-full h-full object-cover blur-2xl scale-110" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0f0f0f]/50 via-[#0f0f0f]/80 to-[#0f0f0f]"></div>
      </div>

      <div className="container mx-auto px-6 -mt-40 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-1"
          >
            <img src={game.image_url} alt={game.title} className="w-full rounded-2xl shadow-2xl border border-white/10" data-testid="game-detail-image" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-2"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h1 className="text-5xl md:text-7xl font-bold tracking-tighter uppercase mb-4" style={{ fontFamily: 'Rajdhani, sans-serif' }} data-testid="game-detail-title">{game.title}</h1>
                <p className="text-lg text-[#B50000] uppercase tracking-wider">{game.categories?.name}</p>
              </div>
              <button onClick={handleToggleWishlist} className="text-gray-400 hover:text-[#B50000] transition-colors" data-testid="wishlist-toggle-button">
                <Heart className={`w-8 h-8 ${inWishlist ? 'fill-[#B50000] text-[#B50000]' : ''}`} />
              </button>
            </div>

            <div className="flex items-center mb-6">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className={`w-6 h-6 ${i < Math.floor(game.rating) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-600'}`} />
              ))}
              <span className="ml-3 text-xl text-gray-400">{game.rating} / 5.0</span>
            </div>

            <p className="text-gray-300 text-lg leading-relaxed mb-8" data-testid="game-detail-description">{game.description}</p>

            <div className="flex items-center gap-6 mb-12">
              <div className="text-6xl font-bold text-white" data-testid="game-detail-price">₹{game.price}</div>
              <button
                onClick={handleAddToCart}
                className="bg-[#B50000] hover:bg-[#FF0000] text-white rounded-full px-12 py-5 font-bold text-xl tracking-wide transition-all duration-300 hover:shadow-[0_0_40px_rgba(255,0,0,0.7)] hover:scale-105 flex items-center"
                data-testid="add-to-cart-detail-button"
              >
                <ShoppingCart className="w-6 h-6 mr-3" /> Add to Cart
              </button>
            </div>
          </motion.div>
        </div>

        {/* Reviews Section */}
        <div className="mt-20">
          <h2 className="text-4xl font-bold tracking-tight uppercase mb-8" data-testid="reviews-section-title">Customer <span className="text-[#B50000]">Reviews</span></h2>

          {user && (
            <form onSubmit={handleSubmitReview} className="bg-[#1a1a1a] border border-white/10 rounded-xl p-6 mb-8" data-testid="review-form">
              <h3 className="text-xl font-semibold mb-4">Write a Review</h3>
              <div className="mb-4">
                <label className="block text-sm text-gray-400 mb-2">Rating</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRating(r)}
                      className="text-3xl"
                      data-testid={`rating-star-${r}`}
                    >
                      <Star className={`w-8 h-8 ${r <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-600'}`} />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your thoughts about this game..."
                rows={4}
                className="w-full bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-gray-600 focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all mb-4"
                required
                data-testid="review-comment-input"
              />
              <button type="submit" className="bg-[#B50000] hover:bg-[#FF0000] text-white rounded-full px-8 py-3 font-bold transition-all" data-testid="submit-review-button">
                Submit Review
              </button>
            </form>
          )}

          <div className="space-y-6" data-testid="reviews-list">
            {reviews.map(review => (
              <div key={review.id} className="bg-[#1a1a1a] border border-white/10 rounded-xl p-6">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-lg font-semibold">{review.users?.full_name || 'Anonymous'}</h4>
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={`w-4 h-4 ${i < review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-600'}`} />
                    ))}
                  </div>
                </div>
                <p className="text-gray-300">{review.comment}</p>
                <p className="text-xs text-gray-500 mt-3">{new Date(review.created_at).toLocaleDateString()}</p>
              </div>
            ))}
            {reviews.length === 0 && <p className="text-gray-400 text-center py-8">No reviews yet. Be the first to review!</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GameDetails;