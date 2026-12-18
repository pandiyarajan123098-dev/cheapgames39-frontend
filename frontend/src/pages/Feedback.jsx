import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Star, CheckCircle, ArrowRight } from "@phosphor-icons/react";
import { FaWhatsapp } from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { WHATSAPP_SUPPORT_NUMBER } from "../utils/whatsapp";

const API = `${process.env.REACT_APP_BACKEND_URL || "http://localhost:5000"}/api`;

const FEEDBACK_CATEGORIES = [
  "Store Experience",
  "Checkout & Payment",
  "Game Delivery",
  "Website UI",
  "Bug Report",
  "Other",
];

const SUGGESTION_CATEGORIES = [
  "Request a Game",
  "Feature Idea",
  "Pricing & Deals",
  "New Platform",
  "Other",
];

const RATING_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

const INPUT_CLASS =
  "w-full h-11 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] focus:border-[#E00000] rounded-xl px-4 text-sm text-[#111111] placeholder-[#999999] outline-none transition";

/**
 * Feedback & Suggestions page allowing customers to share store feedback,
 * report issues, or suggest new games and features.
 */
const Feedback = () => {
  const { user } = useAuth();

  const [type, setType] = useState("feedback");
  const [category, setCategory] = useState(FEEDBACK_CATEGORIES[0]);
  const [rating, setRating] = useState(5);
  const [gameTitle, setGameTitle] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedSummary, setSubmittedSummary] = useState(null);

  useEffect(() => {
    document.title = "Feedback & Suggestions | CheapGames39";
    return () => {
      document.title = "CheapGames39 — Affordable PC Games & Digital Game Deals";
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    setName((prev) => prev || user.user_metadata?.full_name || "");
    setEmail((prev) => prev || user.email || "");
  }, [user]);

  const handleTypeSwitch = (nextType) => {
    setType(nextType);
    setCategory(
      nextType === "suggestion" ? SUGGESTION_CATEGORIES[0] : FEEDBACK_CATEGORIES[0]
    );
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (trimmedMessage.length < 5) {
      setError("Please write at least 5 characters so we can understand your feedback.");
      return;
    }

    try {
      setSubmitting(true);
      await axios.post(`${API}/feedback`, {
        type,
        category,
        rating: type === "feedback" ? rating : undefined,
        game_title: type === "suggestion" && category === "Request a Game" ? gameTitle.trim() : "",
        name: name.trim(),
        email: trimmedEmail,
        message: trimmedMessage,
      });

      setSubmittedSummary({
        type,
        category,
        rating: type === "feedback" ? rating : null,
        gameTitle: type === "suggestion" && category === "Request a Game" ? gameTitle.trim() : "",
      });
      setMessage("");
      setGameTitle("");
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Unable to submit right now. Please try again in a moment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activeCategories = type === "suggestion" ? SUGGESTION_CATEGORIES : FEEDBACK_CATEGORIES;

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 font-sans">
      <div className="max-w-[1120px] mx-auto animate-page-section">
        <Breadcrumbs paths={[{ label: "Feedback & Suggestions" }]} />

        <div className="flex flex-col gap-6 sm:gap-8">
          {/* Page Header */}
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111111]">
              Feedback &amp; <span className="text-[#E00000]">Suggestions</span>
            </h1>
            <p className="text-sm text-[#666666] leading-relaxed max-w-2xl">
              Share your experience with our store, report an issue, or request a game you want added to CheapGames39.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Main Form / Confirmation Column */}
            <div className="lg:col-span-8 bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-7 shadow-xs">
              {submittedSummary ? (
                <div className="py-6 sm:py-8 text-center flex flex-col items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                    <CheckCircle className="w-7 h-7" weight="fill" />
                  </div>
                  <div className="flex flex-col gap-1.5 max-w-md">
                    <h2 className="text-xl font-bold text-[#111111]">
                      {submittedSummary.type === "suggestion"
                        ? "Thank you for your suggestion"
                        : "Thank you for your feedback"}
                    </h2>
                    <p className="text-sm text-[#666666] leading-relaxed">
                      We have received your message under{" "}
                      <span className="font-semibold text-[#111111]">
                        {submittedSummary.category}
                      </span>
                      {submittedSummary.gameTitle
                        ? ` (${submittedSummary.gameTitle})`
                        : ""}
                      . Our team reviews every submission carefully.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setSubmittedSummary(null)}
                      className="h-11 px-5 rounded-xl bg-white border border-[#E5E5E5] hover:bg-[#F5F5F5] text-sm font-semibold text-[#111111] transition"
                    >
                      Send Another
                    </button>
                    <Link
                      to="/games"
                      className="h-11 px-5 rounded-xl bg-[#E00000] hover:bg-[#C80000] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
                    >
                      <span>Browse Games</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
                  {/* Segmented Type Selector */}
                  <div className="grid grid-cols-2 gap-1.5 bg-[#F5F5F5] border border-[#E5E5E5] p-1 rounded-xl select-none">
                    <button
                      type="button"
                      onClick={() => handleTypeSwitch("feedback")}
                      className={`h-10 rounded-lg text-xs sm:text-sm font-bold transition ${
                        type === "feedback"
                          ? "bg-[#E00000] text-white shadow-xs"
                          : "text-[#555555] hover:text-[#111111]"
                      }`}
                    >
                      Share Feedback
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTypeSwitch("suggestion")}
                      className={`h-10 rounded-lg text-xs sm:text-sm font-bold transition ${
                        type === "suggestion"
                          ? "bg-[#E00000] text-white shadow-xs"
                          : "text-[#555555] hover:text-[#111111]"
                      }`}
                    >
                      Suggest / Request Game
                    </button>
                  </div>

                  {/* Topic / Category Pills */}
                  <div className="flex flex-col gap-2.5">
                    <label className="text-xs font-bold text-[#111111]">
                      {type === "suggestion" ? "What is your suggestion about?" : "What is your feedback about?"}
                    </label>
                    <div className="flex flex-wrap gap-2 select-none">
                      {activeCategories.map((cat) => {
                        const selected = category === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                              selected
                                ? "bg-[#E00000] border-[#E00000] text-white shadow-xs"
                                : "bg-white border-[#E5E5E5] text-[#444444] hover:bg-[#F7F7F7] hover:border-[#D4D4D4]"
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Star Rating (for Feedback mode) */}
                  {type === "feedback" && (
                    <div className="flex flex-col gap-2 select-none">
                      <label className="text-xs font-bold text-[#111111]">
                        Overall Experience
                      </label>
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRating(star)}
                              aria-label={`Rate ${star} out of 5`}
                              className="p-1 rounded-lg hover:bg-[#F5F5F5] transition"
                            >
                              <Star
                                weight={star <= rating ? "fill" : "regular"}
                                className={`w-6 h-6 ${
                                  star <= rating ? "text-amber-500" : "text-[#D4D4D8]"
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <span className="text-xs font-semibold text-[#555555]">
                          {RATING_LABELS[rating]} ({rating}/5)
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Requested Game Input (when Suggest -> Request a Game) */}
                  {type === "suggestion" && category === "Request a Game" && (
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="feedback-game-title" className="text-xs font-bold text-[#111111]">
                        Game Title <span className="text-[#888888] font-normal">(Optional)</span>
                      </label>
                      <input
                        id="feedback-game-title"
                        type="text"
                        maxLength={120}
                        value={gameTitle}
                        onChange={(e) => setGameTitle(e.target.value)}
                        placeholder="e.g. Black Myth: Wukong, Red Dead Redemption 2"
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  {/* Name & Email */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="feedback-name" className="text-xs font-bold text-[#111111]">
                        Your Name <span className="text-[#888888] font-normal">(Optional)</span>
                      </label>
                      <input
                        id="feedback-name"
                        type="text"
                        maxLength={100}
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Arjun Kumar"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="feedback-email" className="text-xs font-bold text-[#111111]">
                        Email Address <span className="text-[#E00000]">*</span>
                      </label>
                      <input
                        id="feedback-email"
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (error) setError("");
                        }}
                        placeholder="you@example.com"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  {/* Message */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="feedback-message" className="text-xs font-bold text-[#111111]">
                        {type === "suggestion" ? "Your Suggestion" : "Your Feedback"}{" "}
                        <span className="text-[#E00000]">*</span>
                      </label>
                      <span className="text-[11px] text-[#888888]">
                        {message.length} / 2000
                      </span>
                    </div>
                    <textarea
                      id="feedback-message"
                      rows={5}
                      required
                      maxLength={2000}
                      value={message}
                      onChange={(e) => {
                        setMessage(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder={
                        type === "suggestion"
                          ? "Tell us which game, bundle, or improvement you would like to see..."
                          : "Tell us what worked well or what we can make better..."
                      }
                      className="w-full bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] focus:border-[#E00000] rounded-xl p-4 text-sm text-[#111111] placeholder-[#999999] outline-none transition resize-y min-h-[130px]"
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl px-4 py-3"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 bg-[#E00000] hover:bg-[#C80000] disabled:opacity-50 text-white font-bold text-sm rounded-xl transition active:scale-[0.99]"
                  >
                    {submitting
                      ? "Submitting..."
                      : type === "suggestion"
                      ? "Submit Suggestion"
                      : "Submit Feedback"}
                  </button>
                </form>
              )}
            </div>

            {/* Right Helpful Info Column */}
            <div className="lg:col-span-4 flex flex-col gap-5">
              <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-4">
                <h2 className="text-sm font-bold text-[#111111] pb-3 border-b border-[#F0F0F0]">
                  What You Can Share
                </h2>
                <div className="flex flex-col gap-3.5 text-xs text-[#555555] leading-relaxed">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-[#111111]">Game Requests</span>
                    <span>Let us know which PC titles or combo bundles you want added next.</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-[#111111]">Store Improvements</span>
                    <span>Share ideas to improve search, filters, checkout, or game pages.</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-[#111111]">Bug Reports</span>
                    <span>Report any visual or functional issues you noticed on mobile or desktop.</span>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-3.5">
                <h2 className="text-sm font-bold text-[#111111]">
                  Need Order Support?
                </h2>
                <p className="text-xs text-[#666666] leading-relaxed">
                  For urgent payment verification or delivery assistance, track your order or message our team directly on WhatsApp.
                </p>
                <div className="flex flex-col gap-2.5 pt-1">
                  <Link
                    to="/order-status"
                    className="h-10 px-4 rounded-xl bg-[#F7F7F7] hover:bg-[#EFEFEF] border border-[#E5E5E5] text-xs font-bold text-[#111111] flex items-center justify-center transition"
                  >
                    Track Your Order
                  </Link>
                  <a
                    href={`https://wa.me/${WHATSAPP_SUPPORT_NUMBER}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 px-4 rounded-xl bg-white hover:bg-[#F7F7F7] border border-[#E5E5E5] text-xs font-bold text-[#111111] flex items-center justify-center gap-2 transition"
                  >
                    <FaWhatsapp className="w-4 h-4 text-[#16A34A]" />
                    <span>WhatsApp Support</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Feedback;
