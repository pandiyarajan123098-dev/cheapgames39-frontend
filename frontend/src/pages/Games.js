import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { GameCard } from '../components/GameCard';
import { Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Games = () => {
  const [games, setGames] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const limit = 12;

  useEffect(() => {
    fetchGames();
  }, [search, categoryFilter, sortBy, page]);

  useEffect(() => {
    axios.get(`${API}/categories`).then(res => setCategories(res.data));
  }, []);

  const fetchGames = async () => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (categoryFilter) params.append('category_id', categoryFilter);
    if (sortBy) params.append('sort', sortBy);
    params.append('limit', limit);
    params.append('offset', page * limit);

    const res = await axios.get(`${API}/games?${params.toString()}`);
    setGames(res.data.games);
    setTotal(res.data.total);
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="min-h-screen bg-[#0f0f0f] pt-24 pb-20 px-6">
      <div className="container mx-auto">
        <h1 className="text-5xl md:text-7xl font-bold tracking-tighter uppercase mb-8" style={{ fontFamily: 'Rajdhani, sans-serif' }} data-testid="games-page-title">
          All <span className="text-[#B50000]">Games</span>
        </h1>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
            <input
              type="text"
              placeholder="Search games..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="w-full bg-[#141414] border border-white/10 rounded-lg pl-12 pr-4 py-3 text-white placeholder:text-gray-600 focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
              data-testid="search-input"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
            className="bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
            data-testid="category-filter"
          >
            <option value="">All Categories</option>
            {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
          </select>
          <select
            value={sortBy}
            onChange={(e) => { setSortBy(e.target.value); setPage(0); }}
            className="bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
            data-testid="sort-filter"
          >
            <option value="">Sort By</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>

        {/* Games Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12" data-testid="games-grid">
          {games.map(game => <GameCard key={game.id} game={game} />)}
        </div>

        {games.length === 0 && (
          <div className="text-center py-20">
            <p className="text-gray-400 text-xl">No games found</p>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-4" data-testid="pagination">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="bg-[#141414] hover:bg-[#1a1a1a] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg px-6 py-3 flex items-center transition-colors"
              data-testid="prev-page-button"
            >
              <ChevronLeft className="w-5 h-5 mr-2" /> Previous
            </button>
            <span className="text-gray-400" data-testid="page-info">Page {page + 1} of {totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="bg-[#141414] hover:bg-[#1a1a1a] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg px-6 py-3 flex items-center transition-colors"
              data-testid="next-page-button"
            >
              Next <ChevronRight className="w-5 h-5 ml-2" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Games;