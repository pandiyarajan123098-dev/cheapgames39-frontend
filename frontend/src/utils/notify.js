/**
 * CG39 Notification Helpers (no-op: toast notifications disabled site-wide).
 */
const noop = () => {};

export const notify = {
  addedToCart: noop,
  removedFromCart: noop,
  loginRequiredCart: noop,
  addedToWishlist: noop,
  removedFromWishlist: noop,
  loginRequiredWishlist: noop,
  copied: noop,
  loginSuccess: noop,
  logoutSuccess: noop,
  signupSuccess: noop,
  orderCreated: noop,
  paymentSubmitted: noop,
  reviewSubmitted: noop,
  messageSent: noop,
  success: noop,
  info: noop,
  warning: noop,
  error: noop,
  networkError: noop,
  actionFailed: noop,
};

export default notify;
