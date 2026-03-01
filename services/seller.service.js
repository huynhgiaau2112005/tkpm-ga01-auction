import * as productModel from '../models/product.model.js';
import * as reviewModel from '../models/review.model.js';
import * as productDescUpdateModel from '../models/productDescriptionUpdate.model.js';
import * as biddingHistoryModel from '../models/biddingHistory.model.js';
import * as productCommentModel from '../models/productComment.model.js';
import path from 'path';
import fs from 'fs';

export async function getSellerStats(sellerId) {
  return productModel.getSellerStats(sellerId);
}

export async function findAllProductsBySellerId(sellerId) {
  return productModel.findAllProductsBySellerId(sellerId);
}

export async function findActiveProductsBySellerId(sellerId) {
  return productModel.findActiveProductsBySellerId(sellerId);
}

export async function getPendingProducts(sellerId) {
  const [products, stats] = await Promise.all([
    productModel.findPendingProductsBySellerId(sellerId),
    productModel.getPendingProductsStats(sellerId),
  ]);
  return { products, stats };
}

export async function getSoldProductsWithReviews(sellerId) {
  const [products, stats] = await Promise.all([
    productModel.findSoldProductsBySellerId(sellerId),
    productModel.getSoldProductsStats(sellerId),
  ]);
  const productsWithReview = await Promise.all(
    products.map(async (product) => {
      const review = await reviewModel.getProductReview(
        sellerId,
        product.highest_bidder_id,
        product.id,
      );
      const hasActualReview = review && review.rating !== 0;
      return {
        ...product,
        hasReview: hasActualReview,
        reviewRating: hasActualReview ? (review.rating === 1 ? 'positive' : 'negative') : null,
        reviewComment: hasActualReview ? review.comment : '',
      };
    }),
  );
  return { products: productsWithReview, stats };
}

export async function getExpiredProductsWithReviews(sellerId) {
  const products = await productModel.findExpiredProductsBySellerId(sellerId);
  for (const product of products) {
    if (product.status === 'Cancelled' && product.highest_bidder_id) {
      const review = await reviewModel.getProductReview(
        sellerId,
        product.highest_bidder_id,
        product.id,
      );
      const hasActualReview = review && review.rating !== 0;
      product.hasReview = hasActualReview;
      if (hasActualReview) {
        product.reviewRating = review.rating === 1 ? 'positive' : 'negative';
        product.reviewComment = review.comment;
      }
    }
  }
  return products;
}

export async function addProduct(sellerId, body) {
  const product = body;
  const createdAtUTC = new Date(product.created_at);
  const endAtUTC = new Date(product.end_date);
  const productData = {
    seller_id: sellerId,
    category_id: product.category_id,
    name: product.name,
    starting_price: product.start_price.replace(/,/g, ''),
    step_price: product.step_price.replace(/,/g, ''),
    buy_now_price:
      product.buy_now_price !== '' ? product.buy_now_price.replace(/,/g, '') : null,
    created_at: createdAtUTC,
    end_at: endAtUTC,
    auto_extend: product.auto_extend === '1',
    thumbnail: null,
    description: product.description,
    highest_bidder_id: null,
    current_price: product.start_price.replace(/,/g, ''),
    is_sold: null,
    allow_unrated_bidder: product.allow_new_bidders === '1',
    closed_at: null,
  };
  const returnedID = await productModel.addProduct(productData);
  const dirPath = path.join('public', 'images', 'products').replace(/\\/g, '/');
  const imgs = JSON.parse(product.imgs_list);

  const mainPath = path.join(dirPath, `p${returnedID[0].id}_thumb.jpg`).replace(/\\/g, '/');
  const oldMainPath = path
    .join('public', 'uploads', path.basename(product.thumbnail))
    .replace(/\\/g, '/');
  const savedMainPath = '/' + path.join('images', 'products', `p${returnedID[0].id}_thumb.jpg`).replace(/\\/g, '/');
  fs.renameSync(oldMainPath, mainPath);
  await productModel.updateProductThumbnail(returnedID[0].id, savedMainPath);

  let i = 1;
  const newImgPaths = [];
  for (const imgPath of imgs) {
    const oldPath = path.join('public', 'uploads', path.basename(imgPath)).replace(/\\/g, '/');
    const newPath = path.join(dirPath, `p${returnedID[0].id}_${i}.jpg`).replace(/\\/g, '/');
    const savedPath = '/' + path.join('images', 'products', `p${returnedID[0].id}_${i}.jpg`).replace(/\\/g, '/');
    fs.renameSync(oldPath, newPath);
    newImgPaths.push({ product_id: returnedID[0].id, img_link: savedPath });
    i++;
  }
  await productModel.addProductImages(newImgPaths);
  return returnedID[0].id;
}

export async function cancelProduct(productId, sellerId, reason, highestBidderId) {
  const product = await productModel.cancelProduct(productId, sellerId);
  if (highestBidderId) {
    const reviewModelModule = await import('../models/review.model.js');
    await reviewModelModule.createReview({
      reviewer_id: sellerId,
      reviewee_id: highestBidderId,
      product_id: productId,
      rating: -1,
      comment: reason || 'Auction cancelled by seller',
    });
  }
  return product;
}

export async function rateBidder(sellerId, productId, rating, comment, highestBidderId) {
  const ratingValue = rating === 'positive' ? 1 : -1;
  const existingReview = await reviewModel.findByReviewerAndProduct(sellerId, productId);
  if (existingReview) {
    await reviewModel.updateByReviewerAndProduct(sellerId, productId, {
      rating: ratingValue,
      comment: comment || null,
    });
  } else {
    await reviewModel.createReview({
      reviewer_id: sellerId,
      reviewee_id: highestBidderId,
      product_id: productId,
      rating: ratingValue,
      comment: comment || '',
    });
  }
}

export async function updateBidderRating(sellerId, productId, rating, comment, highestBidderId) {
  const ratingValue = rating === 'positive' ? 1 : -1;
  await reviewModel.updateReview(sellerId, highestBidderId, productId, {
    rating: ratingValue,
    comment: comment || '',
  });
}

export async function appendDescription(sellerId, productId, description) {
  const product = await productModel.findByProductId2(productId, null);
  if (!product) return { error: 'NOT_FOUND' };
  if (product.seller_id !== sellerId) return { error: 'FORBIDDEN' };
  await productDescUpdateModel.addUpdate(productId, description.trim());
  const [bidders, commenters] = await Promise.all([
    biddingHistoryModel.getUniqueBidders(productId),
    productCommentModel.getUniqueCommenters(productId),
  ]);
  const notifyMap = new Map();
  [...bidders, ...commenters].forEach((user) => {
    if (user.id !== sellerId && !notifyMap.has(user.email)) notifyMap.set(user.email, user);
  });
  return { notifyUsers: Array.from(notifyMap.values()), product };
}

export async function getDescriptionUpdates(sellerId, productId) {
  const product = await productModel.findByProductId2(productId, null);
  if (!product) return { error: 'NOT_FOUND' };
  if (product.seller_id !== sellerId) return { error: 'FORBIDDEN' };
  const updates = await productDescUpdateModel.findByProductId(productId);
  return { updates };
}

export async function updateDescriptionUpdate(sellerId, updateId, content) {
  const update = await productDescUpdateModel.findById(updateId);
  if (!update) return { error: 'NOT_FOUND' };
  const product = await productModel.findByProductId2(update.product_id, null);
  if (!product || product.seller_id !== sellerId) return { error: 'FORBIDDEN' };
  await productDescUpdateModel.updateContent(updateId, content.trim());
  return {};
}

export async function deleteDescriptionUpdate(sellerId, updateId) {
  const update = await productDescUpdateModel.findById(updateId);
  if (!update) return { error: 'NOT_FOUND' };
  const product = await productModel.findByProductId2(update.product_id, null);
  if (!product || product.seller_id !== sellerId) return { error: 'FORBIDDEN' };
  await productDescUpdateModel.deleteUpdate(updateId);
  return {};
}
