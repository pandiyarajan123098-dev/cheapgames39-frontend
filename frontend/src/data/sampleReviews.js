/**
 * Sample storefront reviews for local UI preview when fewer than 20 live
 * database reviews exist. Distribution: 10x 5-star (50%), 8x 4-star (40%), 2x 3-star (10%).
 */
export const SAMPLE_REVIEWS = [
  {
    id: "sample-1",
    rating: 5,
    comment: "Account details arrived right after UPI verification. Smooth download and gameplay.",
    game_title: "Red Dead Redemption 2",
    is_verified: false,
    profiles: { full_name: "Arun Kumar" },
  },
  {
    id: "sample-2",
    rating: 4,
    comment: "Good pricing compared to Steam. Setup instructions were clear.",
    game_title: "Grand Theft Auto V",
    is_verified: false,
    profiles: { full_name: "Roshan V" },
  },
  {
    id: "sample-3",
    rating: 5,
    comment: "Combo Pack has a huge library. Totally worth it for story mode games.",
    game_title: "Combo Pack",
    is_verified: false,
    profiles: { full_name: "Karthik R" },
  },
  {
    id: "sample-4",
    rating: 4,
    comment: "Took a few minutes for payment confirmation, after that everything worked properly.",
    game_title: "Elden Ring",
    is_verified: false,
    profiles: { full_name: "Pranav Patil" },
  },
  {
    id: "sample-5",
    rating: 5,
    comment: "Playing Ghost of Tsushima without any issues. Support helped me log in quickly.",
    game_title: "Ghost of Tsushima",
    is_verified: false,
    profiles: { full_name: "Vignesh S" },
  },
  {
    id: "sample-6",
    rating: 3,
    comment: "Game works fine, though verification took slightly longer during peak hours.",
    game_title: "Cyberpunk 2077",
    is_verified: false,
    profiles: { full_name: "Harsha M" },
  },
  {
    id: "sample-7",
    rating: 5,
    comment: "Best budget store for PC single-player titles. Already bought three games here.",
    game_title: "God of War",
    is_verified: false,
    profiles: { full_name: "Dhruv P" },
  },
  {
    id: "sample-8",
    rating: 4,
    comment: "Easy offline activation guide and responsive WhatsApp support.",
    game_title: "Black Myth: Wukong",
    is_verified: false,
    profiles: { full_name: "Ankit Joshi" },
  },
  {
    id: "sample-9",
    rating: 5,
    comment: "Instant access once verified. Running smoothly on my laptop.",
    game_title: "Spider-Man Remastered",
    is_verified: false,
    profiles: { full_name: "Mohan Raj" },
  },
  {
    id: "sample-10",
    rating: 4,
    comment: "Clean checkout process with UPI and clear steps in the dashboard.",
    game_title: "Sekiro",
    is_verified: false,
    profiles: { full_name: "Rehan Parvez" },
  },
  {
    id: "sample-11",
    rating: 5,
    comment: "Great value for money. Much cheaper than buying directly on Steam.",
    game_title: "Forza Horizon 5",
    is_verified: false,
    profiles: { full_name: "Tejas N" },
  },
  {
    id: "sample-12",
    rating: 4,
    comment: "Had a quick question about Steam Guard and got a reply within minutes.",
    game_title: "Resident Evil 4",
    is_verified: false,
    profiles: { full_name: "Yash Sethi" },
  },
  {
    id: "sample-13",
    rating: 5,
    comment: "Everything matched the description. No problems launching the game.",
    game_title: "The Witcher 3",
    is_verified: false,
    profiles: { full_name: "Pavithran S" },
  },
  {
    id: "sample-14",
    rating: 3,
    comment: "Worked after following the offline steps carefully. Support was helpful.",
    game_title: "Hogwarts Legacy",
    is_verified: false,
    profiles: { full_name: "Subham S" },
  },
  {
    id: "sample-15",
    rating: 5,
    comment: "Simple ordering flow and trustworthy delivery. Recommended for PC gamers.",
    game_title: "Assassin's Creed Mirage",
    is_verified: false,
    profiles: { full_name: "Junaid Alam" },
  },
  {
    id: "sample-16",
    rating: 4,
    comment: "Very affordable price and clean account access.",
    game_title: "FC 25",
    is_verified: false,
    profiles: { full_name: "Swapnil P" },
  },
  {
    id: "sample-17",
    rating: 5,
    comment: "Second time ordering from CG39. Reliable every time.",
    game_title: "WWE 2K25",
    is_verified: false,
    profiles: { full_name: "Guri Singh" },
  },
  {
    id: "sample-18",
    rating: 4,
    comment: "Good experience overall, download finished overnight and runs well.",
    game_title: "Call of Duty",
    is_verified: false,
    profiles: { full_name: "Shivam J" },
  },
  {
    id: "sample-19",
    rating: 5,
    comment: "Super smooth purchase and fast delivery after uploading the UPI screenshot.",
    game_title: "Forza Horizon 5",
    is_verified: false,
    profiles: { full_name: "Abhinav S" },
  },
  {
    id: "sample-20",
    rating: 4,
    comment: "Solid store for budget PC games. Will definitely come back for more.",
    game_title: "Red Dead Redemption 2",
    is_verified: false,
    profiles: { full_name: "Naresh S" },
  },
];

export const summarizeReviews = (items) => {
  const distribution = [0, 0, 0, 0, 0];
  let sum = 0;
  items.forEach((r) => {
    const rating = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
    sum += Number(r.rating) || 0;
    distribution[rating - 1] += 1;
  });
  const totalReviews = items.length;
  const averageRating = totalReviews > 0 ? Number((sum / totalReviews).toFixed(1)) : 0;
  return { averageRating, totalReviews, distribution };
};
