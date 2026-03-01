import * as productModel from "../models/product.model.js";
import * as reviewModel from "../models/review.model.js";
import * as userModel from "../models/user.model.js";
import * as watchListModel from "../models/watchlist.model.js";
import * as biddingHistoryModel from "../models/biddingHistory.model.js";
import * as productCommentModel from "../models/productComment.model.js";
import * as categoryModel from "../models/category.model.js";
import * as productDescUpdateModel from "../models/productDescriptionUpdate.model.js";
import * as systemSettingModel from "../models/systemSetting.model.js";
import * as rejectedBidderModel from "../models/rejectedBidder.model.js";
import * as orderModel from "../models/order.model.js";
import * as invoiceModel from "../models/invoice.model.js";
import * as orderChatModel from "../models/orderChat.model.js";
import db from "../utils/db.js";

const ProductServices = {
  getProductStatus: (product) => {
    const now = new Date();
    const endDate = new Date(product.end_at);
    if (product.is_sold === true) return "SOLD";
    if (product.is_sold === false) return "CANCELLED";
    if ((endDate <= now || product.closed_at) && product.highest_bidder_id)
      return "PENDING";
    if (endDate <= now && !product.highest_bidder_id) return "EXPIRED";
    return "ACTIVE";
  },

  getCompleteOrderData: async (productId, userId) => {
    const product = await productModel.findByProductId2(productId, userId);
    if (!product) return { error: "NOT_FOUND" };

    const productStatus = ProductServices.getProductStatus(product);
    if (productStatus !== "PENDING") return { error: "NOT_PENDING", productId };

    const isSeller = product.seller_id === userId;
    const isHighestBidder = product.highest_bidder_id === userId;
    if (!isSeller && !isHighestBidder) return { error: "FORBIDDEN" };

    let order = await orderModel.findByProductId(productId);
    if (!order) {
      const orderData = {
        product_id: productId,
        buyer_id: product.highest_bidder_id,
        seller_id: product.seller_id,
        final_price: product.current_price || product.highest_bid || 0,
      };
      await orderModel.createOrder(orderData);
      order = await orderModel.findByProductId(productId);
    }

    let paymentInvoice = await invoiceModel.getPaymentInvoice(order.id);
    let shippingInvoice = await invoiceModel.getShippingInvoice(order.id);

    // Helper function to parse PostgreSQL arrays
    const parsePgArray = (urls) => {
      if (typeof urls === "string") {
        return urls
          .replace(/^\{/, "")
          .replace(/\}$/, "")
          .split(",")
          .filter((url) => url);
      }
      return urls;
    };

    if (paymentInvoice && paymentInvoice.payment_proof_urls) {
      paymentInvoice.payment_proof_urls = parsePgArray(
        paymentInvoice.payment_proof_urls,
      );
    }

    if (shippingInvoice && shippingInvoice.shipping_proof_urls) {
      shippingInvoice.shipping_proof_urls = parsePgArray(
        shippingInvoice.shipping_proof_urls,
      );
    }

    const messages = await orderChatModel.getMessagesByOrderId(order.id);

    return {
      product,
      order,
      paymentInvoice,
      shippingInvoice,
      messages,
      isSeller,
      isHighestBidder,
    };
  },

  async prepareProductList(products) {
    if (!products) return [];
    const settings = await systemSettingModel.getSettings();
    const N_MINUTES = settings.new_product_limit_minutes;
    const now = new Date();
    return products.map((product) => {
      const created = new Date(product.created_at);
      const isNew = now - created < N_MINUTES * 60 * 1000;
      return { ...product, is_new: isNew };
    });
  },

  async getCategoryPageData(categoryId, sort, page, userId) {
    const limit = 3;
    const offset = (page - 1) * limit;
    const category = await categoryModel.findByCategoryId(categoryId);
    let categoryIds = [categoryId];
    if (category && category.parent_id === null) {
      const childCategories =
        await categoryModel.findChildCategoryIds(categoryId);
      categoryIds = [categoryId, ...childCategories.map((c) => c.id)];
    }
    const list = await productModel.findByCategoryIds(
      categoryIds,
      limit,
      offset,
      sort,
      userId,
    );
    const products = await ProductServices.prepareProductList(list);
    const total = await productModel.countByCategoryIds(categoryIds);
    const totalCount = parseInt(total.count, 10) || 0;
    const nPages = Math.ceil(totalCount / limit);
    let from = (page - 1) * limit + 1;
    let to = page * limit;
    if (to > totalCount) to = totalCount;
    if (totalCount === 0) {
      from = 0;
      to = 0;
    }
    return {
      products,
      totalCount,
      from,
      to,
      currentPage: page,
      totalPages: nPages,
      categoryId,
      categoryName: category ? category.name : null,
      sort,
    };
  },

  async getSearchPageData(q, logic, sort, page, userId) {
    const limit = 3;
    const offset = (page - 1) * limit;
    const keywords = q.trim();
    const list = await productModel.searchPageByKeywords(
      keywords,
      limit,
      offset,
      userId,
      logic,
      sort,
    );
    const products = await ProductServices.prepareProductList(list);
    const total = await productModel.countByKeywords(keywords, logic);
    const totalCount = parseInt(total.count, 10) || 0;
    const nPages = Math.ceil(totalCount / limit);
    let from = (page - 1) * limit + 1;
    let to = page * limit;
    if (to > totalCount) to = totalCount;
    if (totalCount === 0) {
      from = 0;
      to = 0;
    }
    return {
      products,
      totalCount,
      from,
      to,
      currentPage: page,
      totalPages: nPages,
      q,
      logic,
      sort,
    };
  },

  async getDetailData(productId, userId, options = {}) {
    const { commentPage = 1, commentsPerPage = 2 } = options;
    const product = await productModel.findByProductId2(productId, userId);
    if (!product) return { error: "NOT_FOUND" };

    const now = new Date();
    const endDate = new Date(product.end_at);
    if (endDate <= now && !product.closed_at && product.is_sold === null) {
      await productModel.updateProduct(productId, { closed_at: endDate });
      product.closed_at = endDate;
    }

    let productStatus = "ACTIVE";
    if (product.is_sold === true) productStatus = "SOLD";
    else if (product.is_sold === false) productStatus = "CANCELLED";
    else if ((endDate <= now || product.closed_at) && product.highest_bidder_id)
      productStatus = "PENDING";
    else if (endDate <= now && !product.highest_bidder_id)
      productStatus = "EXPIRED";
    else if (endDate > now && !product.closed_at) productStatus = "ACTIVE";

    if (
      productStatus !== "ACTIVE" &&
      (!userId ||
        (product.seller_id !== userId && product.highest_bidder_id !== userId))
    ) {
      return { error: "FORBIDDEN", productStatus };
    }

    const offset = (commentPage - 1) * commentsPerPage;
    const [
      related_products,
      descriptionUpdates,
      biddingHistory,
      comments,
      totalComments,
      rejectedBidders,
    ] = await Promise.all([
      productModel.findRelatedProducts(productId),
      productDescUpdateModel.findByProductId(productId),
      biddingHistoryModel.getBiddingHistory(productId),
      productCommentModel.getCommentsByProductId(
        productId,
        commentsPerPage,
        offset,
      ),
      productCommentModel.countCommentsByProductId(productId),
      userId && product.seller_id === userId
        ? rejectedBidderModel.getRejectedBidders(productId)
        : [],
    ]);

    if (comments.length > 0) {
      const commentIds = comments.map((c) => c.id);
      const allReplies =
        await productCommentModel.getRepliesByCommentIds(commentIds);
      const repliesMap = new Map();
      for (const reply of allReplies) {
        if (!repliesMap.has(reply.parent_id))
          repliesMap.set(reply.parent_id, []);
        repliesMap.get(reply.parent_id).push(reply);
      }
      for (const comment of comments)
        comment.replies = repliesMap.get(comment.id) || [];
    }

    const totalPages = Math.ceil(totalComments / commentsPerPage);
    const [
      sellerRatingObject,
      sellerReviews,
      bidderRatingObject,
      bidderReviews,
    ] = await Promise.all([
      reviewModel.calculateRatingPoint(product.seller_id),
      reviewModel.getReviewsByUserId(product.seller_id),
      product.highest_bidder_id
        ? reviewModel.calculateRatingPoint(product.highest_bidder_id)
        : { rating_point: null },
      product.highest_bidder_id
        ? reviewModel.getReviewsByUserId(product.highest_bidder_id)
        : [],
    ]);

    const showPaymentButton = !!(
      userId &&
      productStatus === "PENDING" &&
      (product.seller_id === userId || product.highest_bidder_id === userId)
    );

    return {
      product,
      productStatus,
      descriptionUpdates,
      biddingHistory,
      rejectedBidders,
      comments,
      related_products,
      seller_rating_point: sellerRatingObject?.rating_point ?? null,
      seller_has_reviews: sellerReviews.length > 0,
      bidder_rating_point: bidderRatingObject?.rating_point ?? null,
      bidder_has_reviews: bidderReviews.length > 0,
      commentPage,
      totalPages,
      totalComments,
      showPaymentButton,
    };
  },

  async getBiddingHistoryPageData(productId) {
    const product = await productModel.findByProductId2(productId, null);
    if (!product) return { error: "NOT_FOUND" };
    const biddingHistory =
      await biddingHistoryModel.getBiddingHistory(productId);
    return { product, biddingHistory };
  },

  async addToWatchlist(userId, productId) {
    const isInWatchlist = await watchListModel.isInWatchlist(userId, productId);
    if (!isInWatchlist) await watchListModel.addToWatchlist(userId, productId);
  },

  async removeFromWatchlist(userId, productId) {
    await watchListModel.removeFromWatchlist(userId, productId);
  },

  async getBidHistory(productId) {
    return biddingHistoryModel.getBiddingHistory(productId);
  },

  async createComment(productId, userId, content, parentId) {
    await productCommentModel.createComment(
      productId,
      userId,
      content.trim(),
      parentId || null,
    );
    const product = await productModel.findByProductId2(productId, null);
    const commenter = await userModel.findById(userId);
    const seller = product ? await userModel.findById(product.seller_id) : null;
    return {
      product,
      commenter,
      seller,
      isSellerReplying: product && userId === product.seller_id,
    };
  },

  async submitPayment(orderId, userId, body) {
    const order = await orderModel.findById(orderId);
    if (!order || order.buyer_id !== userId) return { error: "UNAUTHORIZED" };
    await invoiceModel.createPaymentInvoice({
      order_id: orderId,
      issuer_id: userId,
      payment_method: body.payment_method,
      payment_proof_urls: body.payment_proof_urls,
      note: body.note,
    });
    await orderModel.updateShippingInfo(orderId, {
      shipping_address: body.shipping_address,
      shipping_phone: body.shipping_phone,
    });
    await orderModel.updateStatus(orderId, "payment_submitted", userId);
    return {};
  },

  async confirmPayment(orderId, userId) {
    const order = await orderModel.findById(orderId);
    if (!order || order.seller_id !== userId) return { error: "UNAUTHORIZED" };
    const paymentInvoice = await invoiceModel.getPaymentInvoice(orderId);
    if (!paymentInvoice) return { error: "NO_INVOICE" };
    await invoiceModel.verifyInvoice(paymentInvoice.id);
    await orderModel.updateStatus(orderId, "payment_confirmed", userId);
    return {};
  },

  async submitShipping(orderId, userId, body) {
    const order = await orderModel.findById(orderId);
    if (!order || order.seller_id !== userId) return { error: "UNAUTHORIZED" };
    await invoiceModel.createShippingInvoice({
      order_id: orderId,
      issuer_id: userId,
      tracking_number: body.tracking_number,
      shipping_provider: body.shipping_provider,
      shipping_proof_urls: body.shipping_proof_urls,
      note: body.note,
    });
    await orderModel.updateStatus(orderId, "shipped", userId);
    return {};
  },

  async confirmDelivery(orderId, userId) {
    const order = await orderModel.findById(orderId);
    if (!order || order.buyer_id !== userId) return { error: "UNAUTHORIZED" };
    await orderModel.updateStatus(orderId, "delivered", userId);
    return {};
  },

  async submitRating(orderId, userId, body) {
    const order = await orderModel.findById(orderId);
    if (!order || (order.buyer_id !== userId && order.seller_id !== userId))
      return { error: "UNAUTHORIZED" };
    const isBuyer = order.buyer_id === userId;
    const reviewerId = userId;
    const revieweeId = isBuyer ? order.seller_id : order.buyer_id;
    const ratingValue = body.rating === "positive" ? 1 : -1;
    const existingReview = await reviewModel.findByReviewerAndProduct(
      reviewerId,
      order.product_id,
    );
    if (existingReview) {
      await reviewModel.updateByReviewerAndProduct(
        reviewerId,
        order.product_id,
        {
          rating: ratingValue,
          comment: body.comment || null,
        },
      );
    } else {
      await reviewModel.create({
        reviewer_id: reviewerId,
        reviewed_user_id: revieweeId,
        product_id: order.product_id,
        rating: ratingValue,
        comment: body.comment || null,
      });
    }
    const buyerReview = await reviewModel.getProductReview(
      order.buyer_id,
      order.seller_id,
      order.product_id,
    );
    const sellerReview = await reviewModel.getProductReview(
      order.seller_id,
      order.buyer_id,
      order.product_id,
    );
    if (buyerReview && sellerReview) {
      await orderModel.updateStatus(orderId, "completed", userId);
      await db("products")
        .where("id", order.product_id)
        .update({ is_sold: true, closed_at: new Date() });
    }
    return {};
  },

  async completeTransaction(orderId, userId) {
    const order = await orderModel.findById(orderId);
    if (!order || (order.buyer_id !== userId && order.seller_id !== userId))
      return { error: "UNAUTHORIZED" };
    const isBuyer = order.buyer_id === userId;
    const reviewerId = userId;
    const revieweeId = isBuyer ? order.seller_id : order.buyer_id;
    const existingReview = await reviewModel.findByReviewerAndProduct(
      reviewerId,
      order.product_id,
    );
    if (!existingReview) {
      await reviewModel.create({
        reviewer_id: reviewerId,
        reviewed_user_id: revieweeId,
        product_id: order.product_id,
        rating: 0,
        comment: null,
      });
    }
    const buyerReview = await reviewModel.getProductReview(
      order.buyer_id,
      order.seller_id,
      order.product_id,
    );
    const sellerReview = await reviewModel.getProductReview(
      order.seller_id,
      order.buyer_id,
      order.product_id,
    );
    if (buyerReview && sellerReview) {
      await orderModel.updateStatus(orderId, "completed", userId);
      await db("products")
        .where("id", order.product_id)
        .update({ is_sold: true, closed_at: new Date() });
    }
    return {};
  },

  async sendOrderMessage(orderId, userId, message) {
    const order = await orderModel.findById(orderId);
    if (!order || (order.buyer_id !== userId && order.seller_id !== userId))
      return { error: "UNAUTHORIZED" };
    await orderChatModel.sendMessage({
      order_id: orderId,
      sender_id: userId,
      message,
    });
    return {};
  },

  async getOrderMessages(orderId, userId) {
    const order = await orderModel.findById(orderId);
    if (!order || (order.buyer_id !== userId && order.seller_id !== userId))
      return { error: "UNAUTHORIZED" };
    return orderChatModel.getMessagesByOrderId(orderId);
  },

  async unrejectBidder(productId, bidderId, sellerId) {
    const product = await productModel.findByProductId2(productId, sellerId);
    if (!product) return { error: "NOT_FOUND" };
    if (product.seller_id !== sellerId) return { error: "UNAUTHORIZED" };
    const now = new Date();
    const endDate = new Date(product.end_at);
    if (product.is_sold !== null || endDate <= now || product.closed_at)
      return { error: "INVALID_STATE" };
    await rejectedBidderModel.unrejectBidder(productId, bidderId);
    return {};
  },

  async placeBid(userId, productId, bidAmount) {
    return db.transaction(async (trx) => {
      const product = await trx("products")
        .where("id", productId)
        .forUpdate()
        .first();
      if (!product) throw new Error("Product not found");
      const previousHighestBidderId = product.highest_bidder_id;
      const previousPrice = parseFloat(
        product.current_price || product.starting_price,
      );
      if (product.is_sold === true)
        throw new Error("This product has already been sold");
      if (product.seller_id === userId)
        throw new Error("You cannot bid on your own product");
      const isRejected = await trx("rejected_bidders")
        .where("product_id", productId)
        .where("bidder_id", userId)
        .first();
      if (isRejected)
        throw new Error(
          "You have been rejected from bidding on this product by the seller",
        );
      const ratingPoint = await reviewModel.calculateRatingPoint(userId);
      const userReviews = await reviewModel.getReviewsByUserId(userId);
      const hasReviews = userReviews.length > 0;
      if (!hasReviews) {
        if (!product.allow_unrated_bidder)
          throw new Error(
            "This seller does not allow unrated bidders to bid on this product.",
          );
      } else if (
        ratingPoint.rating_point < 0 ||
        ratingPoint.rating_point === 0 ||
        ratingPoint.rating_point <= 0.8
      ) {
        throw new Error(
          "You are not eligible to place bids due to your rating.",
        );
      }
      const now = new Date();
      const endDate = new Date(product.end_at);
      if (now > endDate) throw new Error("Auction has ended");
      const currentPrice = parseFloat(
        product.current_price || product.starting_price,
      );
      if (bidAmount <= currentPrice)
        throw new Error(
          `Bid must be higher than current price (${currentPrice.toLocaleString()} VND)`,
        );
      const minIncrement = parseFloat(product.step_price);
      if (bidAmount < currentPrice + minIncrement)
        throw new Error(
          `Bid must be at least ${minIncrement.toLocaleString()} VND higher than current price`,
        );
      let extendedEndTime = null;
      if (product.auto_extend) {
        const settings = await systemSettingModel.getSettings();
        const triggerMinutes = settings?.auto_extend_trigger_minutes;
        const extendMinutes = settings?.auto_extend_duration_minutes;
        const endTime = new Date(product.end_at);
        const minutesRemaining = (endTime - now) / (1000 * 60);
        if (minutesRemaining <= triggerMinutes) {
          extendedEndTime = new Date(
            endTime.getTime() + extendMinutes * 60 * 1000,
          );
          product.end_at = extendedEndTime;
        }
      }
      let newCurrentPrice,
        newHighestBidderId,
        newHighestMaxPrice,
        shouldCreateHistory = true;
      const buyNowPrice = product.buy_now_price
        ? parseFloat(product.buy_now_price)
        : null;
      let buyNowTriggered = false;
      if (
        buyNowPrice &&
        product.highest_bidder_id &&
        product.highest_max_price &&
        product.highest_bidder_id !== userId
      ) {
        const currentHighestMaxPrice = parseFloat(product.highest_max_price);
        if (currentHighestMaxPrice >= buyNowPrice) {
          newCurrentPrice = buyNowPrice;
          newHighestBidderId = product.highest_bidder_id;
          newHighestMaxPrice = currentHighestMaxPrice;
          buyNowTriggered = true;
        }
      }
      if (!buyNowTriggered) {
        if (product.highest_bidder_id === userId) {
          newCurrentPrice = parseFloat(
            product.current_price || product.starting_price,
          );
          newHighestBidderId = userId;
          newHighestMaxPrice = bidAmount;
          shouldCreateHistory = false;
        } else if (!product.highest_bidder_id || !product.highest_max_price) {
          newCurrentPrice = product.starting_price;
          newHighestBidderId = userId;
          newHighestMaxPrice = bidAmount;
        } else {
          const currentHighestMaxPrice = parseFloat(product.highest_max_price);
          const currentHighestBidderId = product.highest_bidder_id;
          if (bidAmount < currentHighestMaxPrice) {
            newCurrentPrice = bidAmount;
            newHighestBidderId = currentHighestBidderId;
            newHighestMaxPrice = currentHighestMaxPrice;
          } else if (bidAmount === currentHighestMaxPrice) {
            newCurrentPrice = bidAmount;
            newHighestBidderId = currentHighestBidderId;
            newHighestMaxPrice = currentHighestMaxPrice;
          } else {
            newCurrentPrice = currentHighestMaxPrice + minIncrement;
            newHighestBidderId = userId;
            newHighestMaxPrice = bidAmount;
          }
        }
        if (buyNowPrice && newCurrentPrice >= buyNowPrice) {
          newCurrentPrice = buyNowPrice;
          buyNowTriggered = true;
        }
      }
      const productSold = buyNowTriggered;
      const updateData = {
        current_price: newCurrentPrice,
        highest_bidder_id: newHighestBidderId,
        highest_max_price: newHighestMaxPrice,
      };
      if (productSold) {
        updateData.end_at = new Date();
        updateData.closed_at = new Date();
      } else if (extendedEndTime) updateData.end_at = extendedEndTime;
      await trx("products").where("id", productId).update(updateData);
      if (shouldCreateHistory) {
        await trx("bidding_history").insert({
          product_id: productId,
          bidder_id: newHighestBidderId,
          current_price: newCurrentPrice,
        });
      }
      await trx.raw(
        `INSERT INTO auto_bidding (product_id, bidder_id, max_price) VALUES (?, ?, ?) ON CONFLICT (product_id, bidder_id) DO UPDATE SET max_price = EXCLUDED.max_price, created_at = NOW()`,
        [productId, userId, bidAmount],
      );
      return {
        newCurrentPrice,
        newHighestBidderId,
        userId,
        bidAmount,
        productSold,
        autoExtended: !!extendedEndTime,
        newEndTime: extendedEndTime,
        productName: product.name,
        sellerId: product.seller_id,
        previousHighestBidderId,
        previousPrice,
        priceChanged: previousPrice !== newCurrentPrice,
      };
    });
  },

  async rejectBidder(productId, bidderId, sellerId) {
    let rejectedBidderInfo = null;
    let productInfo = null;
    let sellerInfo = null;
    await db.transaction(async (trx) => {
      const product = await trx("products")
        .where("id", productId)
        .forUpdate()
        .first();
      if (!product) throw new Error("Product not found");
      if (product.seller_id !== sellerId)
        throw new Error("Only the seller can reject bidders");
      const now = new Date();
      const endDate = new Date(product.end_at);
      if (product.is_sold !== null || endDate <= now || product.closed_at)
        throw new Error("Can only reject bidders for active auctions");
      const autoBid = await trx("auto_bidding")
        .where("product_id", productId)
        .where("bidder_id", bidderId)
        .first();
      if (!autoBid)
        throw new Error("This bidder has not placed a bid on this product");
      rejectedBidderInfo = await trx("users").where("id", bidderId).first();
      productInfo = product;
      sellerInfo = await trx("users").where("id", sellerId).first();
      await trx("rejected_bidders")
        .insert({
          product_id: productId,
          bidder_id: bidderId,
          seller_id: sellerId,
        })
        .onConflict(["product_id", "bidder_id"])
        .ignore();
      await trx("bidding_history")
        .where("product_id", productId)
        .where("bidder_id", bidderId)
        .del();
      await trx("auto_bidding")
        .where("product_id", productId)
        .where("bidder_id", bidderId)
        .del();
      const allAutoBids = await trx("auto_bidding")
        .where("product_id", productId)
        .orderBy("max_price", "desc");
      const bidderIdNum = parseInt(bidderId, 10);
      const highestBidderIdNum = parseInt(product.highest_bidder_id, 10);
      const wasHighestBidder = highestBidderIdNum === bidderIdNum;
      if (allAutoBids.length === 0) {
        await trx("products")
          .where("id", productId)
          .update({
            highest_bidder_id: null,
            current_price: product.starting_price,
            highest_max_price: null,
          });
      } else if (allAutoBids.length === 1) {
        const winner = allAutoBids[0];
        const newPrice = product.starting_price;
        await trx("products")
          .where("id", productId)
          .update({
            highest_bidder_id: winner.bidder_id,
            current_price: newPrice,
            highest_max_price: winner.max_price,
          });
        if (wasHighestBidder || product.current_price !== newPrice) {
          await trx("bidding_history").insert({
            product_id: productId,
            bidder_id: winner.bidder_id,
            current_price: newPrice,
          });
        }
      } else if (wasHighestBidder) {
        const firstBidder = allAutoBids[0];
        const secondBidder = allAutoBids[1];
        let newPrice = secondBidder.max_price + product.step_price;
        if (newPrice > firstBidder.max_price) newPrice = firstBidder.max_price;
        await trx("products")
          .where("id", productId)
          .update({
            highest_bidder_id: firstBidder.bidder_id,
            current_price: newPrice,
            highest_max_price: firstBidder.max_price,
          });
        const lastHistory = await trx("bidding_history")
          .where("product_id", productId)
          .orderBy("created_at", "desc")
          .first();
        if (!lastHistory || lastHistory.current_price !== newPrice) {
          await trx("bidding_history").insert({
            product_id: productId,
            bidder_id: firstBidder.bidder_id,
            current_price: newPrice,
          });
        }
      }
    });
    return { rejectedBidderInfo, productInfo, sellerInfo };
  },

  async getSellerRatingsData(sellerId) {
    const seller = await userModel.findById(sellerId);
    if (!seller) return { error: "NOT_FOUND" };
    const ratingData = await reviewModel.calculateRatingPoint(sellerId);
    const reviews = await reviewModel.getReviewsByUserId(sellerId);
    return {
      sellerName: seller.fullname,
      rating_point: ratingData ? ratingData.rating_point : 0,
      totalReviews: reviews.length,
      positiveReviews: reviews.filter((r) => r.rating === 1).length,
      negativeReviews: reviews.filter((r) => r.rating === -1).length,
      reviews,
    };
  },

  async getBidderRatingsData(bidderId) {
    const bidder = await userModel.findById(bidderId);
    if (!bidder) return { error: "NOT_FOUND" };
    const ratingData = await reviewModel.calculateRatingPoint(bidderId);
    const reviews = await reviewModel.getReviewsByUserId(bidderId);
    const maskedName = bidder.fullname
      ? bidder.fullname
          .split("")
          .map((char, index) => (index % 2 === 0 ? char : "*"))
          .join("")
      : "";
    return {
      bidderName: maskedName,
      rating_point: ratingData ? ratingData.rating_point : 0,
      totalReviews: reviews.length,
      positiveReviews: reviews.filter((r) => r.rating === 1).length,
      negativeReviews: reviews.filter((r) => r.rating === -1).length,
      reviews,
    };
  },
};

export default ProductServices;
