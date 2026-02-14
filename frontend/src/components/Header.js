import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { ShoppingCart, User, Menu, X, LogOut } from 'lucide-react';

export const Header = () => {
  const { user, logout } = useAuth();
  const { cartCount } = useCart();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#0f0f0f]/80 backdrop-blur-xl border-b border-white/5 h-20">
      <div className="container mx-auto px-6 md:px-12 h-full flex items-center justify-between">
        <Link to="/" className="text-3xl font-bold tracking-tighter" style={{ fontFamily: 'Rajdhani, sans-serif' }} data-testid="logo-link">
          <span className="text-white">CHEAP</span>
          <span className="text-[#B50000]">GAMES39</span>
        </Link>

        <nav className="hidden md:flex items-center space-x-8">
          <Link to="/" className="text-sm font-medium text-gray-400 hover:text-white transition-colors uppercase tracking-widest" data-testid="nav-home">Home</Link>
          <Link to="/games" className="text-sm font-medium text-gray-400 hover:text-white transition-colors uppercase tracking-widest" data-testid="nav-games">Games</Link>
          <Link to="/offers" className="text-sm font-medium text-gray-400 hover:text-white transition-colors uppercase tracking-widest" data-testid="nav-offers">Offers</Link>
          <Link to="/contact" className="text-sm font-medium text-gray-400 hover:text-white transition-colors uppercase tracking-widest" data-testid="nav-contact">Contact</Link>
        </nav>

        <div className="flex items-center space-x-6">
          <Link to="/cart" className="relative" data-testid="cart-icon">
            <ShoppingCart className="w-6 h-6 text-gray-400 hover:text-white transition-colors" />
            {cartCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-[#B50000] text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold" data-testid="cart-count">{cartCount}</span>
            )}
          </Link>

          <div className="relative">
            <button onClick={() => setUserMenuOpen(!userMenuOpen)} className="flex items-center space-x-2" data-testid="user-menu-button">
              <User className="w-6 h-6 text-gray-400 hover:text-white transition-colors" />
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-[#1a1a1a] border border-white/10 rounded-lg shadow-xl py-2" data-testid="user-dropdown">
                {user ? (
                  <>
                    <Link to="/dashboard" className="block px-4 py-2 text-sm text-gray-300 hover:bg-white/5" onClick={() => setUserMenuOpen(false)} data-testid="dashboard-link">Dashboard</Link>
                    <Link to="/wishlist" className="block px-4 py-2 text-sm text-gray-300 hover:bg-white/5" onClick={() => setUserMenuOpen(false)} data-testid="wishlist-link">Wishlist</Link>
                    {user.role === 'admin' && (
                      <Link to="/admin" className="block px-4 py-2 text-sm text-[#B50000] hover:bg-white/5" onClick={() => setUserMenuOpen(false)} data-testid="admin-link">Admin Panel</Link>
                    )}
                    <button onClick={() => { handleLogout(); setUserMenuOpen(false); }} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-white/5 flex items-center" data-testid="logout-button">
                      <LogOut className="w-4 h-4 mr-2" /> Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="block px-4 py-2 text-sm text-gray-300 hover:bg-white/5" onClick={() => setUserMenuOpen(false)} data-testid="login-link">Login</Link>
                    <Link to="/signup" className="block px-4 py-2 text-sm text-[#B50000] hover:bg-white/5" onClick={() => setUserMenuOpen(false)} data-testid="signup-link">Sign Up</Link>
                  </>
                )}
              </div>
            )}
          </div>

          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="md:hidden" data-testid="mobile-menu-toggle">
            {mobileMenuOpen ? <X className="w-6 h-6 text-white" /> : <Menu className="w-6 h-6 text-white" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-[#141414] border-t border-white/5" data-testid="mobile-menu">
          <nav className="container mx-auto px-6 py-4 flex flex-col space-y-3">
            <Link to="/" className="text-sm text-gray-300 hover:text-white" onClick={() => setMobileMenuOpen(false)} data-testid="mobile-nav-home">Home</Link>
            <Link to="/games" className="text-sm text-gray-300 hover:text-white" onClick={() => setMobileMenuOpen(false)} data-testid="mobile-nav-games">Games</Link>
            <Link to="/offers" className="text-sm text-gray-300 hover:text-white" onClick={() => setMobileMenuOpen(false)} data-testid="mobile-nav-offers">Offers & Giveaway</Link>
            <Link to="/contact" className="text-sm text-gray-300 hover:text-white" onClick={() => setMobileMenuOpen(false)} data-testid="mobile-nav-contact">Contact</Link>
          </nav>
        </div>
      )}
    </header>
  );
};