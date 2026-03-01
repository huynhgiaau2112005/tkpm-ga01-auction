import bcrypt from 'bcryptjs';
import * as userModel from '../models/user.model.js';
import * as upgradeRequestModel from '../models/upgradeRequest.model.js';
import * as watchlistModel from '../models/watchlist.model.js';
import * as reviewModel from '../models/review.model.js';
import * as autoBiddingModel from '../models/autoBidding.model.js';

export function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

const OTP_EXPIRY_MS = 15 * 60 * 1000;

export async function getRatingsData(userId) {
  const ratingData = await reviewModel.calculateRatingPoint(userId);
  const rating_point = ratingData ? ratingData.rating_point : 0;
  const reviews = await reviewModel.getReviewsByUserId(userId);
  const totalReviews = reviews.length;
  const positiveReviews = reviews.filter((r) => r.rating === 1).length;
  const negativeReviews = reviews.filter((r) => r.rating === -1).length;
  return { rating_point, reviews, totalReviews, positiveReviews, negativeReviews };
}

export async function getProfile(userId) {
  return userModel.findById(userId);
}

export async function updateProfile(userId, entity) {
  return userModel.update(userId, entity);
}

export async function findUserByEmail(email) {
  return userModel.findByEmail(email);
}

export async function createOtp(userId, otpCode, purpose) {
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  return userModel.createOtp({
    user_id: userId,
    otp_code: otpCode,
    purpose,
    expires_at: expiresAt,
  });
}

export async function findValidOtp({ user_id, otp_code, purpose }) {
  return userModel.findValidOtp({ user_id, otp_code, purpose });
}

export async function markOtpUsed(otpId) {
  return userModel.markOtpUsed(otpId);
}

export async function verifyUserEmail(userId) {
  return userModel.verifyUserEmail(userId);
}

export async function addUser(userData) {
  return userModel.add(userData);
}

export async function forgotPasswordSendOtp(email) {
  const user = await userModel.findByEmail(email);
  if (!user) return { error: 'NOT_FOUND' };
  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  await userModel.createOtp({
    user_id: user.id,
    otp_code: otp,
    purpose: 'reset_password',
    expires_at: expiresAt,
  });
  return { user, otp };
}

export async function verifyForgotPasswordOtp(email, otp) {
  const user = await userModel.findByEmail(email);
  if (!user) return { error: 'USER_NOT_FOUND' };
  const otpRecord = await userModel.findValidOtp({
    user_id: user.id,
    otp_code: otp,
    purpose: 'reset_password',
  });
  if (!otpRecord) return { error: 'INVALID_OTP' };
  await userModel.markOtpUsed(otpRecord.id);
  return { user };
}

export async function resetPassword(email, newPassword) {
  const user = await userModel.findByEmail(email);
  if (!user) return { error: 'NOT_FOUND' };
  const hashedPassword = bcrypt.hashSync(newPassword, 10);
  await userModel.update(user.id, { password_hash: hashedPassword });
  return {};
}

export async function signinCheck(email, password) {
  const user = await userModel.findByEmail(email);
  if (!user) return { error: 'INVALID' };
  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) return { error: 'INVALID' };
  if (!user.email_verified) return { needVerify: true, user };
  return { user };
}

export async function signupValidateAndCreate(body) {
  const { fullname, email, address, password, confirmPassword } = body;
  const errors = {};
  const old = { fullname, email, address };
  if (!fullname) errors.fullname = 'Full name is required';
  if (!address) errors.address = 'Address is required';
  if (!email) errors.email = 'Email is required';
  const isEmailExist = await userModel.findByEmail(email);
  if (isEmailExist) errors.email = 'Email is already in use';
  if (!password) errors.password = 'Password is required';
  if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match';
  if (Object.keys(errors).length > 0) return { errors, old };
  const hashedPassword = bcrypt.hashSync(password, 10);
  const user = {
    email,
    fullname,
    address,
    password_hash: hashedPassword,
    role: 'bidder',
  };
  const newUser = await userModel.add(user);
  return { user: newUser, old };
}

export async function verifyEmailOtp(email, otp) {
  const user = await userModel.findByEmail(email);
  if (!user) return { error: 'USER_NOT_FOUND' };
  const otpRecord = await userModel.findValidOtp({
    user_id: user.id,
    otp_code: otp,
    purpose: 'verify_email',
  });
  if (!otpRecord) return { error: 'INVALID_OTP' };
  await userModel.markOtpUsed(otpRecord.id);
  await userModel.verifyUserEmail(user.id);
  return { user };
}

export async function getUpgradeRequest(userId) {
  return upgradeRequestModel.findByUserId(userId);
}

export async function submitUpgradeRequest(userId) {
  await userModel.markUpgradePending(userId);
  await upgradeRequestModel.createUpgradeRequest(userId);
}

export async function getWatchlistPage(userId, page, limit) {
  const offset = (page - 1) * limit;
  const watchlistProducts = await watchlistModel.searchPageByUserId(userId, limit, offset);
  const total = await watchlistModel.countByUserId(userId);
  const totalCount = Number(total.count);
  const nPages = Math.ceil(totalCount / limit);
  let from = (page - 1) * limit + 1;
  let to = page * limit;
  if (to > totalCount) to = totalCount;
  if (totalCount === 0) { from = 0; to = 0; }
  return {
    products: watchlistProducts,
    totalCount,
    from,
    to,
    currentPage: page,
    totalPages: nPages,
  };
}

export async function getBiddingProducts(userId) {
  return autoBiddingModel.getBiddingProductsByBidderId(userId);
}

export async function getWonAuctionsWithRatings(userId) {
  const wonAuctions = await autoBiddingModel.getWonAuctionsByBidderId(userId);
  for (const product of wonAuctions) {
    const review = await reviewModel.findByReviewerAndProduct(userId, product.id);
    if (review && review.rating !== 0) {
      product.has_rated_seller = true;
      product.seller_rating = review.rating === 1 ? 'positive' : 'negative';
      product.seller_rating_comment = review.comment;
    } else {
      product.has_rated_seller = false;
    }
  }
  return wonAuctions;
}

export async function rateSeller(userId, productId, sellerId, rating, comment) {
  const ratingValue = rating === 'positive' ? 1 : -1;
  const existingReview = await reviewModel.findByReviewerAndProduct(userId, productId);
  if (existingReview) {
    await reviewModel.updateByReviewerAndProduct(userId, productId, {
      rating: ratingValue,
      comment: comment || null,
    });
  } else {
    await reviewModel.create({
      reviewer_id: userId,
      reviewed_user_id: sellerId,
      product_id: productId,
      rating: ratingValue,
      comment: comment || null,
    });
  }
}

export async function updateRateSeller(userId, productId, rating, comment) {
  const ratingValue = rating === 'positive' ? 1 : -1;
  await reviewModel.updateByReviewerAndProduct(userId, productId, {
    rating: ratingValue,
    comment: comment || null,
  });
}
