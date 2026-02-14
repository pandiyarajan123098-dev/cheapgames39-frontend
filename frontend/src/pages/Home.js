import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Marquee from 'react-fast-marquee';
import axios from 'axios';
import { GameCard } from '../components/GameCard';
import { ArrowRight, Zap, Shield, Sparkles } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Home = () => {
  const [featuredGames, setFeaturedGames] = useState([]);
  const [trendingGames, setTrendingGames] = useState([]);
  const [countdown, setCountdown] = useState({ hours: 23, minutes: 59, seconds: 59 });

  useEffect(() => {
    axios.get(`${API}/games?limit=8`).then(res => {
      setFeaturedGames(res.data.games.slice(0, 4));
      setTrendingGames(res.data.games.slice(4, 8));
    });

    const timer = setInterval(() => {
      setCountdown(prev => {
        let { hours, minutes, seconds } = prev;
        seconds--;
        if (seconds < 0) {
          seconds = 59;
          minutes--;
        }
        if (minutes < 0) {
          minutes = 59;
          hours--;
        }
        if (hours < 0) {
          hours = 23;
        }
        return { hours, minutes, seconds };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-[#0f0f0f]">
      {/* Hero Section */}
      <section className="relative h-[90vh] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1636036704268-017faa3b6557?w=1920"
            alt="Gaming Setup"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0f0f0f]/80 to-[#0f0f0f]"></div>
        </div>
        
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="relative z-10 text-center px-6"
        >
          <h1 className="text-6xl md:text-8xl font-bold tracking-tighter uppercase mb-6 text-glow" style={{ fontFamily: 'Rajdhani, sans-serif' }} data-testid="hero-title">
            LEVEL UP YOUR <span className="text-[#B50000]">GAME</span>
          </h1>
          <p className="text-xl md:text-2xl text-gray-400 mb-8 max-w-2xl mx-auto">Get the best PC games at unbeatable prices. Instant delivery, secure payment, limitless entertainment.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/games">
              <button className="bg-[#B50000] hover:bg-[#FF0000] text-white rounded-full px-8 py-4 font-bold tracking-wide transition-all duration-300 hover:shadow-[0_0_30px_rgba(255,0,0,0.6)] hover:scale-105 flex items-center justify-center" data-testid="browse-games-button">
                Browse Games <ArrowRight className="ml-2 w-5 h-5" />
              </button>
            </Link>
            <Link to="/offers">
              <button className="bg-transparent border border-white/20 hover:border-[#FF0000] text-white rounded-full px-8 py-4 font-medium transition-all duration-300 hover:bg-[#FF0000]/10" data-testid="offers-button">
                View Offers
              </button>
            </Link>
          </div>
        </motion.div>

        {/* Floating Features */}
        <div className="absolute bottom-20 left-0 right-0 z-10">
          <div className="container mx-auto px-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-black/40 backdrop-blur-md border border-white/10 p-6 rounded-2xl hover:bg-black/60 transition-all"
              >
                <Zap className="w-8 h-8 text-[#B50000] mb-3" />
                <h3 className="text-white font-semibold text-lg mb-2">Instant Delivery</h3>
                <p className="text-gray-400 text-sm">Get your games immediately after purchase</p>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="bg-black/40 backdrop-blur-md border border-white/10 p-6 rounded-2xl hover:bg-black/60 transition-all"
              >
                <Shield className="w-8 h-8 text-[#B50000] mb-3" />
                <h3 className="text-white font-semibold text-lg mb-2">Secure Payment</h3>
                <p className="text-gray-400 text-sm">Safe and encrypted transactions</p>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="bg-black/40 backdrop-blur-md border border-white/10 p-6 rounded-2xl hover:bg-black/60 transition-all"
              >
                <Sparkles className="w-8 h-8 text-[#B50000] mb-3" />
                <h3 className="text-white font-semibold text-lg mb-2">Best Prices</h3>
                <p className="text-gray-400 text-sm">Unbeatable deals on top titles</p>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Games */}
      <section className="py-20 px-6">
        <div className="container mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-12"
          >
            <h2 className="text-4xl md:text-6xl font-bold tracking-tight uppercase mb-4" data-testid="featured-section-title">Featured <span className="text-[#B50000]">Games</span></h2>
            <p className="text-gray-400 text-lg">Handpicked titles you can't miss</p>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" data-testid="featured-games-grid">
            {featuredGames.map(game => <GameCard key={game.id} game={game} />)}
          </div>
        </div>
      </section>

      {/* Limited Time Offer */}
      <section className="py-20 px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-[#B50000]/20 to-transparent"></div>
        <div className="container mx-auto relative z-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="bg-[#1a1a1a] border border-[#B50000]/30 rounded-3xl p-12 text-center"
          >
            <h2 className="text-5xl md:text-7xl font-bold tracking-tighter uppercase mb-6 text-glow" data-testid="limited-offer-title">
              FLASH <span className="text-[#B50000]">SALE</span>
            </h2>
            <p className="text-xl text-gray-300 mb-8">Massive discounts on selected titles. Hurry up before time runs out!</p>
            <div className="flex justify-center gap-6 mb-8" data-testid="countdown-timer">
              <div className="bg-black/60 rounded-xl p-6 min-w-[100px]">
                <div className="text-5xl font-bold text-[#B50000]">{String(countdown.hours).padStart(2, '0')}</div>
                <div className="text-sm text-gray-400 mt-2 uppercase tracking-wider">Hours</div>
              </div>
              <div className="bg-black/60 rounded-xl p-6 min-w-[100px]">
                <div className="text-5xl font-bold text-[#B50000]">{String(countdown.minutes).padStart(2, '0')}</div>
                <div className="text-sm text-gray-400 mt-2 uppercase tracking-wider">Minutes</div>
              </div>
              <div className="bg-black/60 rounded-xl p-6 min-w-[100px]">
                <div className="text-5xl font-bold text-[#B50000]">{String(countdown.seconds).padStart(2, '0')}</div>
                <div className="text-sm text-gray-400 mt-2 uppercase tracking-wider">Seconds</div>
              </div>
            </div>
            <Link to="/games">
              <button className="bg-[#B50000] hover:bg-[#FF0000] text-white rounded-full px-12 py-4 font-bold text-lg tracking-wide transition-all duration-300 hover:shadow-[0_0_40px_rgba(255,0,0,0.7)] animate-pulse-red" data-testid="shop-now-button">
                SHOP NOW
              </button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Trending Games Marquee */}
      <section className="py-20">
        <div className="mb-12 px-6">
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight uppercase text-center" data-testid="trending-section-title">
            <span className="text-[#B50000]">Trending</span> Now
          </h2>
        </div>
        <Marquee speed={50} gradient={false} className="py-4">
          {trendingGames.map(game => (
            <div key={game.id} className="mx-4 w-64">
              <GameCard game={game} />
            </div>
          ))}
        </Marquee>
      </section>
    </div>
  );
};

export default Home;