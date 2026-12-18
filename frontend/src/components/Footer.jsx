import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  ShieldCheck,
  InstagramLogo,
  DiscordLogo,
} from '@phosphor-icons/react';
import logo from "../logo.png";
import { FaWhatsapp } from 'react-icons/fa';

const FooterLink = ({ to, href, children }) => (
  <li>
    {href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[13px] sm:text-sm transition-colors duration-150 hover:text-[#FF3B30]"
        style={{ color: '#B8B8C2', textDecoration: 'none' }}
      >
        {children}
      </a>
    ) : (
      <Link
        to={to}
        className="text-[13px] sm:text-sm transition-colors duration-150 hover:text-[#FF3B30]"
        style={{ color: '#B8B8C2', textDecoration: 'none' }}
      >
        {children}
      </Link>
    )}
  </li>
);

const ColHeading = ({ children }) => (
  <h4
    className="text-[11px] font-extrabold uppercase tracking-[0.14em] mb-3"
    style={{ color: '#FFFFFF' }}
  >
    {children}
  </h4>
);

export const Footer = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isGameDetailsRoute = /^\/games?\/[^/]+/.test(location.pathname);

  const handleLogout = async () => {
    try { await logout(); navigate('/'); }
    catch (err) { console.error(err); }
  };

  return (
    <footer className="select-none" style={{ backgroundColor: '#18181B', color: '#FFFFFF', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
      {/* MAIN FOOTER COLUMNS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11">
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-x-6 gap-y-8 lg:gap-10">
          {/* Brand Summary */}
          <div className="col-span-2 lg:col-span-5 flex flex-col gap-3">
            <Link to="/" className="inline-flex items-center gap-2.5 w-fit" style={{ textDecoration: 'none' }}>
              <img src={logo} alt="CG39 Logo" loading="lazy" decoding="async" className="w-8 h-8 object-contain shrink-0" />
              <span className="font-black text-base uppercase tracking-wider" style={{ color: '#FFFFFF' }}>
                CG<span style={{ color: '#E10600' }}>39</span> Game Store
              </span>
            </Link>
            <p className="text-xs sm:text-sm leading-relaxed max-w-sm" style={{ color: '#A1A1AA' }}>
              Digital PC &amp; console game store offering verified accounts, multi-game bundles, fast delivery, and simple UPI checkout.
            </p>

            {/* Social Links */}
            <div className="flex items-center gap-2.5 pt-1">
              {[
                {
                  href: 'https://www.instagram.com/cheapgames39.official?igsh=MTUxajEzMjNuZWY2MA==',
                  label: 'Instagram',
                  icon: InstagramLogo,
                },
                {
                  href: 'https://discord.gg/d9JKQgH5g',
                  label: 'Discord',
                  icon: DiscordLogo,
                },
                {
                  href: 'https://wa.me/916379490178',
                  label: 'WhatsApp',
                  icon: FaWhatsapp,
                },
              ].map(({ href, label, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="w-9 h-9 rounded-xl flex items-center justify-center transition hover:scale-105"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: '#D4D4D8',
                  }}
                >
                  <Icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Browse Store */}
          <div className="col-span-1 lg:col-span-2">
            <ColHeading>Browse</ColHeading>
            <ul className="list-none m-0 p-0 flex flex-col gap-2">
              <FooterLink to="/games">All Games</FooterLink>
              <FooterLink to="/games?is_new=true">Latest Releases</FooterLink>
              <FooterLink to="/games?is_bundle=true">Combo Packs</FooterLink>
              <FooterLink to="/offers">Special Offers</FooterLink>
              <FooterLink to="/games?maxPrice=99">Under ₹99</FooterLink>
            </ul>
          </div>

          {/* Account */}
          <div className="col-span-1 lg:col-span-2">
            <ColHeading>Account</ColHeading>
            <ul className="list-none m-0 p-0 flex flex-col gap-2">
              <FooterLink to="/dashboard">My Orders</FooterLink>
              <FooterLink to="/wishlist">Wishlist</FooterLink>
              <FooterLink to="/cart">Shopping Cart</FooterLink>
              {user ? (
                <li>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="bg-transparent border-none p-0 text-[13px] sm:text-sm cursor-pointer transition-colors duration-150 hover:text-[#FF3B30]"
                    style={{ color: '#B8B8C2' }}
                  >
                    Sign Out
                  </button>
                </li>
              ) : (
                <FooterLink to="/login">Sign In</FooterLink>
              )}
            </ul>
          </div>

          {/* Help & Support */}
          <div className="col-span-2 lg:col-span-3 pt-4 border-t border-white/10 lg:pt-0 lg:border-t-0">
            <ColHeading>Help &amp; Support</ColHeading>
            <ul className="list-none m-0 p-0 grid grid-cols-2 lg:grid-cols-1 gap-x-6 gap-y-2">
              <FooterLink to="/order-status">Track Your Order</FooterLink>
              <FooterLink to="/faq">FAQ &amp; Help</FooterLink>
              <FooterLink to="/contact">Contact Us</FooterLink>
              <FooterLink to="/feedback">Feedback &amp; Suggestions</FooterLink>
              <FooterLink href="https://wa.me/916379490178">WhatsApp Support</FooterLink>
            </ul>
          </div>
        </div>
      </div>

      {/* 3. BOTTOM LEGAL & PAYMENT BAR */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <p className="m-0 text-center sm:text-left" style={{ color: '#A1A1AA' }}>
            © 2026 CG39 Game Store. All rights reserved.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-6">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold" style={{ color: '#A1A1AA' }}>
              <ShieldCheck weight="fill" className="w-4 h-4 shrink-0" style={{ color: '#10B981' }} />
              <span>UPI Accepted</span>
              <span className="pl-2">Secure Checkout</span>
            </span>
            <div className="flex items-center gap-5">
              <Link
                to="/terms"
                className="text-xs transition-colors hover:text-[#FFFFFF]"
                style={{ color: '#A1A1AA', textDecoration: 'none' }}
              >
                Terms &amp; Refunds
              </Link>
              <Link
                to="/privacy"
                className="text-xs transition-colors hover:text-[#FFFFFF]"
                style={{ color: '#A1A1AA', textDecoration: 'none' }}
              >
                Privacy Policy
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* FLOATING WHATSAPP */}
      <a
        href="https://whatsapp.com/channel/0029Vb8WvNiGehEGfRVnMr2T"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contact us on WhatsApp"
        title="Contact us on WhatsApp"
        className={`fixed right-4 lg:right-6 bg-[#25D366] hover:bg-[#20ba56] text-white rounded-full w-[50px] h-[50px] md:w-[56px] md:h-[56px] items-center justify-center shadow-md hover:shadow-lg transition-all duration-200 hover:scale-105 active:scale-95 z-40 ${
          isGameDetailsRoute
            ? "hidden lg:flex lg:bottom-[5.75rem]"
            : "flex bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-6"
        }`}
      >
        <FaWhatsapp size={26} style={{ color: '#FFFFFF' }} className="shrink-0" />
      </a>
    </footer>
  );
};