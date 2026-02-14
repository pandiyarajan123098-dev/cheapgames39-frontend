import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from './AuthContext';

const CartContext = createContext();
const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const CartProvider = ({ children }) => {
  const { token, user } = useAuth();
  const [cart, setCart] = useState([]);
  const [cartCount, setCartCount] = useState(0);

  const fetchCart = async () => {
    if (!token) {
      setCart([]);
      setCartCount(0);
      return;
    }
    try {
      const res = await axios.get(`${API}/cart`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCart(res.data);
      setCartCount(res.data.reduce((sum, item) => sum + item.quantity, 0));
    } catch (error) {
      console.error('Error fetching cart:', error);
    }
  };

  useEffect(() => {
    if (user) {
      fetchCart();
    }
  }, [user, token]);

  const addToCart = async (game_id, quantity = 1) => {
    if (!token) {
      throw new Error('Please login to add items to cart');
    }
    await axios.post(`${API}/cart`, { game_id, quantity }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    await fetchCart();
  };

  const updateCartItem = async (cart_id, quantity) => {
    await axios.put(`${API}/cart/${cart_id}?quantity=${quantity}`, {}, {
      headers: { Authorization: `Bearer ${token}` }
    });
    await fetchCart();
  };

  const removeFromCart = async (cart_id) => {
    await axios.delete(`${API}/cart/${cart_id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    await fetchCart();
  };

  const clearCart = () => {
    setCart([]);
    setCartCount(0);
  };

  return (
    <CartContext.Provider value={{ cart, cartCount, addToCart, updateCartItem, removeFromCart, clearCart, fetchCart }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);