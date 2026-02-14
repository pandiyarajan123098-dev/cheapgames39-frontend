import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { User, Package, Heart } from 'lucide-react';
import { motion } from 'framer-motion';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Dashboard = () => {
  const { user, token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('orders');

  useEffect(() => {
    if (token) {
      axios.get(`${API}/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(res => setOrders(res.data));
    }
  }, [token]);

  return (
    <div className="min-h-screen bg-[#0f0f0f] pt-24 pb-20 px-6">
      <div className="container mx-auto max-w-6xl">
        <h1 className="text-5xl md:text-7xl font-bold tracking-tighter uppercase mb-12" style={{ fontFamily: 'Rajdhani, sans-serif' }} data-testid="dashboard-title">
          My <span className="text-[#B50000]">Dashboard</span>
        </h1>

        {/* User Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#1a1a1a] border border-white/10 rounded-xl p-8 mb-8"
        >
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 bg-[#B50000] rounded-full flex items-center justify-center">
              <User className="w-10 h-10 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold mb-1" data-testid="user-name">{user?.full_name}</h2>
              <p className="text-gray-400" data-testid="user-email">{user?.email}</p>
              {user?.role === 'admin' && <span className="inline-block mt-2 bg-[#B50000] text-white text-xs px-3 py-1 rounded-full">Admin</span>}
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-[#1a1a1a] border border-white/10 rounded-xl p-6"
          >
            <Package className="w-8 h-8 text-[#B50000] mb-3" />
            <div className="text-3xl font-bold mb-1" data-testid="total-orders-count">{orders.length}</div>
            <div className="text-gray-400 text-sm">Total Orders</div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-[#1a1a1a] border border-white/10 rounded-xl p-6"
          >
            <Package className="w-8 h-8 text-[#B50000] mb-3" />
            <div className="text-3xl font-bold mb-1">{orders.reduce((sum, o) => sum + (o.order_items?.length || 0), 0)}</div>
            <div className="text-gray-400 text-sm">Games Purchased</div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-[#1a1a1a] border border-white/10 rounded-xl p-6"
          >
            <Package className="w-8 h-8 text-[#B50000] mb-3" />
            <div className="text-3xl font-bold mb-1">₹{orders.reduce((sum, o) => sum + parseFloat(o.total_price || 0), 0)}</div>
            <div className="text-gray-400 text-sm">Total Spent</div>
          </motion.div>
        </div>

        {/* Order History */}
        <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-8">
          <h2 className="text-3xl font-bold mb-6" data-testid="order-history-title">Order History</h2>
          {orders.length === 0 ? (
            <p className="text-gray-400 text-center py-8" data-testid="no-orders-message">No orders yet</p>
          ) : (
            <div className="space-y-6" data-testid="orders-list">
              {orders.map(order => (
                <div key={order.id} className="bg-[#141414] border border-white/10 rounded-lg p-6" data-testid={`order-${order.id}`}>
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-semibold mb-1">Order #{order.id}</h3>
                      <p className="text-sm text-gray-400">{new Date(order.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-[#B50000]">₹{order.total_price}</div>
                      <span className="inline-block mt-2 bg-green-500/20 text-green-400 text-xs px-3 py-1 rounded-full">{order.status}</span>
                    </div>
                  </div>
                  <div className="border-t border-white/10 pt-4">
                    <h4 className="text-sm text-gray-400 mb-3">Items:</h4>
                    <div className="space-y-2">
                      {order.order_items?.map(item => (
                        <div key={item.id} className="flex justify-between text-sm">
                          <span>{item.games?.title} x {item.quantity}</span>
                          <span className="text-gray-400">₹{item.price}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;