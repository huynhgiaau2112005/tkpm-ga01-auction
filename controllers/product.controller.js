import db from "../utils/db.js";
import * as reviewModel from "../models/review.model.js";
import * as userModel from "../models/user.model.js";
import * as biddingHistoryModel from "../models/biddingHistory.model.js";
import * as productCommentModel from "../models/productComment.model.js";
import ProductServices from "../services/product.services.js";
import { sendMail } from "../utils/mailer.js";

const ProductController = {
  getCategoryPage: async (req, res) => {
    const userId = req.session.authUser ? req.session.authUser.id : null;
    const sort = req.query.sort || "";
    const categoryId = req.query.catid;
    const page = parseInt(req.query.page, 10) || 1;
    const data = await ProductServices.getCategoryPageData(
      categoryId,
      sort,
      page,
      userId,
    );
    res.render("vwProduct/list", data);
  },

  getSearchPage: async (req, res) => {
    const userId = req.session.authUser ? req.session.authUser.id : null;
    const q = req.query.q || "";
    const logic = req.query.logic || "and";
    const sort = req.query.sort || "";
    if (q.length === 0) {
      return res.render("vwProduct/list", {
        q,
        logic,
        sort,
        products: [],
        totalCount: 0,
        from: 0,
        to: 0,
        currentPage: 1,
        totalPages: 0,
      });
    }
    const page = parseInt(req.query.page, 10) || 1;
    const data = await ProductServices.getSearchPageData(
      q,
      logic,
      sort,
      page,
      userId,
    );
    res.render("vwProduct/list", data);
  },

  completeOrder: async (req, res) => {
    const userId = req.session.authUser.id;
    const productId = req.query.id;

    if (!productId) {
      return res.redirect("/");
    }

    const result = await ProductServices.getCompleteOrderData(
      productId,
      userId,
    );

    // Xử lý điều hướng dựa trên kết quả từ Service
    if (result.error === "NOT_FOUND") {
      return res.status(404).render("404", { message: "Product not found" });
    }

    if (result.error === "NOT_PENDING") {
      return res.redirect(`/products/detail?id=${result.productId}`);
    }

    if (result.error === "FORBIDDEN") {
      return res.status(403).render("403", {
        message: "You do not have permission to access this page",
      });
    }

    // Render view với dữ liệu thành công
    res.render("vwProduct/complete-order", {
      ...result,
      currentUserId: userId,
    });
  },

  uploadImage: async (req, res) => {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    const urls = req.files.map((file) => `uploads/${file.filename}`);
    res.json({ success: true, urls });
  },

  buyNow: async (req, res) => {
    const { productId } = req.body;
    const userId = req.session.authUser.id;

    await db.transaction(async (trx) => {
      // 1. Get product information
      const product = await trx("products")
        .leftJoin("users as seller", "products.seller_id", "seller.id")
        .where("products.id", productId)
        .select("products.*", "seller.fullname as seller_name")
        .first();

      if (!product) {
        throw new Error("Product not found");
      }

      // 2. Check if user is the seller
      if (product.seller_id === userId) {
        throw new Error("Seller cannot buy their own product");
      }

      // 3. Check if product is still ACTIVE
      const now = new Date();
      const endDate = new Date(product.end_at);

      if (product.is_sold !== null) {
        throw new Error("Product is no longer available");
      }

      if (endDate <= now || product.closed_at) {
        throw new Error("Auction has already ended");
      }

      // 4. Check if buy_now_price exists
      if (!product.buy_now_price) {
        throw new Error("Buy Now option is not available for this product");
      }

      const buyNowPrice = parseFloat(product.buy_now_price);

      // 5. Check if bidder is rejected
      const isRejected = await trx("rejected_bidders")
        .where({ product_id: productId, bidder_id: userId })
        .first();

      if (isRejected) {
        throw new Error("You have been rejected from bidding on this product");
      }

      // 6. Check if bidder is unrated and product doesn't allow unrated bidders
      if (!product.allow_unrated_bidder) {
        const bidder = await trx("users").where("id", userId).first();
        const ratingData = await reviewModel.calculateRatingPoint(userId);
        const ratingPoint = ratingData ? ratingData.rating_point : 0;

        if (ratingPoint === 0) {
          throw new Error(
            "This product does not allow bidders without ratings",
          );
        }
      }

      // 7. Close the auction immediately at buy now price
      // Mark as buy_now_purchase to distinguish from regular bidding wins
      await trx("products").where("id", productId).update({
        current_price: buyNowPrice,
        highest_bidder_id: userId,
        highest_max_price: buyNowPrice,
        end_at: now,
        closed_at: now,
        is_buy_now_purchase: true,
      });

      // 8. Create bidding history record
      // Mark this record as a Buy Now purchase (not a regular bid)
      await trx("bidding_history").insert({
        product_id: productId,
        bidder_id: userId,
        current_price: buyNowPrice,
        is_buy_now: true,
      });

      // Note: We do NOT insert into auto_bidding table for Buy Now purchases
      // Reason: Buy Now is a direct purchase, not an auto bid. If we insert here,
      // it could create inconsistency where another bidder has higher max_price
      // in auto_bidding table but this user is the highest_bidder in products table.
      // The bidding_history record above is sufficient to track this purchase.
    });

    res.json({
      success: true,
      message:
        "Congratulations! You have successfully purchased the product at Buy Now price. Please proceed to payment.",
      redirectUrl: `/products/complete-order?id=${productId}`,
    });
  },

  getDetail: async (req, res) => {
    const userId = req.session.authUser ? req.session.authUser.id : null;
    const productId = req.query.id;
    const commentPage = parseInt(req.query.commentPage, 10) || 1;
    const data = await ProductServices.getDetailData(productId, userId, {
      commentPage,
    });
    if (data.error === "NOT_FOUND")
      return res.status(404).render("404", { message: "Product not found" });
    if (data.error === "FORBIDDEN")
      return res.status(403).render("403", {
        message: "You do not have permission to view this product",
      });
    const success_message = req.session.success_message;
    const error_message = req.session.error_message;
    delete req.session.success_message;
    delete req.session.error_message;
    res.render("vwProduct/details", {
      ...data,
      authUser: req.session.authUser,
      success_message,
      error_message,
    });
  },

  getBiddingHistory: async (req, res) => {
    const productId = req.query.id;
    if (!productId) return res.redirect("/");
    const result = await ProductServices.getBiddingHistoryPageData(productId);
    if (result.error === "NOT_FOUND")
      return res.status(404).render("404", { message: "Product not found" });
    res.render("vwProduct/biddingHistory", {
      product: result.product,
      biddingHistory: result.biddingHistory,
    });
  },

  addWatchlist: async (req, res) => {
    await ProductServices.addToWatchlist(
      req.session.authUser.id,
      req.body.productId,
    );
    res.redirect(req.headers.referer || "/");
  },

  removeWatchlist: async (req, res) => {
    await ProductServices.removeFromWatchlist(
      req.session.authUser.id,
      req.body.productId,
    );
    res.redirect(req.headers.referer || "/");
  },

  postBid: async (req, res) => {
    const userId = req.session.authUser.id;
    const productId = parseInt(req.body.productId, 10);
    const bidAmount = parseFloat(String(req.body.bidAmount).replace(/,/g, ""));
    const result = await ProductServices.placeBid(
      userId,
      productId,
      bidAmount,
    );
    const productUrl = `${req.protocol}://${req.get("host")}/products/detail?id=${productId}`;
    (async () => {
      const [seller, currentBidder, previousBidder] = await Promise.all([
            userModel.findById(result.sellerId),
            userModel.findById(result.userId),
            result.previousHighestBidderId &&
            result.previousHighestBidderId !== result.userId
              ? userModel.findById(result.previousHighestBidderId)
              : null,
          ]);
          const emailPromises = [];
          if (seller?.email) {
            emailPromises.push(
              sendMail({
                to: seller.email,
                subject: `💰 New bid on your product: ${result.productName}`,
                html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;"><div style="background: linear-gradient(135deg, #72AEC8 0%, #5a9ab8 100%); padding: 30px; text-align: center;"><h1 style="color: white; margin: 0;">New Bid Received!</h1></div><div style="padding: 30px;"><p>Dear <strong>${seller.fullname}</strong>,</p><p>Your product has received a new bid:</p><p><strong>${result.productName}</strong></p><p style="font-size: 28px; color: #72AEC8;">${new Intl.NumberFormat("en-US").format(result.newCurrentPrice)} VND</p><a href="${productUrl}" style="display: inline-block; background: #72AEC8; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">View Product</a></div></div>`,
              }),
            );
          }
          if (currentBidder?.email) {
            const isWinning = result.newHighestBidderId === result.userId;
            emailPromises.push(
              sendMail({
                to: currentBidder.email,
                subject: isWinning
                  ? `✅ You're winning: ${result.productName}`
                  : `📊 Bid placed: ${result.productName}`,
                html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;"><div style="padding: 30px;"><p>Dear <strong>${currentBidder.fullname}</strong>,</p><p>${isWinning ? "You are currently the highest bidder!" : "Your bid has been placed."}</p><p><strong>${result.productName}</strong></p><p>Current Price: <strong>${new Intl.NumberFormat("en-US").format(result.newCurrentPrice)} VND</strong></p><a href="${productUrl}" style="display: inline-block; background: #72AEC8; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">View Auction</a></div></div>`,
              }),
            );
          }
          if (previousBidder?.email && result.priceChanged) {
            const wasOutbid =
              result.newHighestBidderId !== result.previousHighestBidderId;
            emailPromises.push(
              sendMail({
                to: previousBidder.email,
                subject: wasOutbid
                  ? `⚠️ You've been outbid: ${result.productName}`
                  : `📊 Price updated: ${result.productName}`,
                html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;"><div style="padding: 30px;"><p>Dear <strong>${previousBidder.fullname}</strong>,</p><p>New current price: <strong>${new Intl.NumberFormat("en-US").format(result.newCurrentPrice)} VND</strong></p><a href="${productUrl}" style="display: inline-block; background: #28a745; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">${wasOutbid ? "Place New Bid" : "View Auction"}</a></div></div>`,
              }),
            );
          }
      if (emailPromises.length > 0) await Promise.all(emailPromises);
    })();
    let baseMessage = "";
    if (result.productSold) {
      baseMessage =
        result.newHighestBidderId === result.userId
          ? `Congratulations! You won the product with Buy Now price: ${result.newCurrentPrice.toLocaleString()} VND. Please proceed to payment.`
          : `Product has been sold to another bidder at Buy Now price: ${result.newCurrentPrice.toLocaleString()} VND.`;
    } else if (result.newHighestBidderId === result.userId) {
      baseMessage = `Bid placed successfully! Current price: ${result.newCurrentPrice.toLocaleString()} VND (Your max: ${result.bidAmount.toLocaleString()} VND)`;
    } else {
      baseMessage = `Bid placed! Another bidder is currently winning at ${result.newCurrentPrice.toLocaleString()} VND`;
    }
    if (result.autoExtended)
      baseMessage += ` | Auction extended to ${new Date(result.newEndTime).toLocaleString("vi-VN")}`;
    req.session.success_message = baseMessage;
    res.redirect(`/products/detail?id=${productId}`);
  },

  postComment: async (req, res) => {
    const { productId, content, parentId } = req.body;
    const userId = req.session.authUser.id;
    if (!content || content.trim().length === 0) {
      req.session.error_message = "Comment cannot be empty";
      return res.redirect(`/products/detail?id=${productId}`);
    }
    const { product, commenter, seller, isSellerReplying } =
      await ProductServices.createComment(productId, userId, content, parentId);
    const productUrl = `${req.protocol}://${req.get("host")}/products/detail?id=${productId}`;
    if (isSellerReplying && parentId) {
      const bidders = await biddingHistoryModel.getUniqueBidders(productId);
      const commenters = await productCommentModel.getUniqueCommenters(productId);
      const recipientsMap = new Map();
      [...bidders, ...commenters].forEach((u) => {
        if (u.id !== product.seller_id && u.email)
          recipientsMap.set(u.id, { email: u.email, fullname: u.fullname });
      });
      for (const [, recipient] of recipientsMap) {
        await sendMail({
          to: recipient.email,
          subject: `Seller answered a question on: ${product.name}`,
          html: `<div style="font-family: Arial, sans-serif; max-width: 600px;"><h2>Seller Response</h2><p>Dear <strong>${recipient.fullname}</strong>,</p><p>Product: <strong>${product.name}</strong></p><p>Answer: ${content}</p><a href="${productUrl}" style="display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">View Product</a></div>`,
        });
      }
    } else if (seller?.email && userId !== product.seller_id) {
      await sendMail({
        to: seller.email,
        subject: parentId
          ? `New reply on your product: ${product.name}`
          : `New question about your product: ${product.name}`,
        html: `<div style="font-family: Arial, sans-serif; max-width: 600px;"><p><strong>Product:</strong> ${product.name}</p><p><strong>From:</strong> ${commenter?.fullname}</p><p>${content}</p><a href="${productUrl}" style="display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">View Product</a></div>`,
      });
    }
    req.session.success_message = "Comment posted successfully!";
    res.redirect(`/products/detail?id=${productId}`);
  },

  getBidHistory: async (req, res) => {
    const productId = parseInt(req.params.productId, 10);
    const history = await ProductServices.getBidHistory(productId);
    res.json({ success: true, data: history });
  },

  submitPayment: async (req, res) => {
    const result = await ProductServices.submitPayment(
      req.params.orderId,
      req.session.authUser.id,
      req.body,
    );
    if (result.error) return res.status(403).json({ error: "Unauthorized" });
    res.json({ success: true, message: "Payment submitted successfully" });
  },

  confirmPayment: async (req, res) => {
    const result = await ProductServices.confirmPayment(
      req.params.orderId,
      req.session.authUser.id,
    );
    if (result.error === "UNAUTHORIZED")
      return res.status(403).json({ error: "Unauthorized" });
    if (result.error === "NO_INVOICE")
      return res.status(400).json({ error: "No payment invoice found" });
    res.json({ success: true, message: "Payment confirmed successfully" });
  },

  submitShipping: async (req, res) => {
    const result = await ProductServices.submitShipping(
      req.params.orderId,
      req.session.authUser.id,
      req.body,
    );
    if (result.error) return res.status(403).json({ error: "Unauthorized" });
    res.json({
      success: true,
      message: "Shipping info submitted successfully",
    });
  },

  confirmDelivery: async (req, res) => {
    const result = await ProductServices.confirmDelivery(
      req.params.orderId,
      req.session.authUser.id,
    );
    if (result.error) return res.status(403).json({ error: "Unauthorized" });
    res.json({ success: true, message: "Delivery confirmed successfully" });
  },

  submitRating: async (req, res) => {
    const result = await ProductServices.submitRating(
      req.params.orderId,
      req.session.authUser.id,
      req.body,
    );
    if (result.error) return res.status(403).json({ error: "Unauthorized" });
    res.json({ success: true, message: "Rating submitted successfully" });
  },

  completeTransaction: async (req, res) => {
    const result = await ProductServices.completeTransaction(
      req.params.orderId,
      req.session.authUser.id,
    );
    if (result.error) return res.status(403).json({ error: "Unauthorized" });
    res.json({ success: true, message: "Transaction completed" });
  },

  sendMessage: async (req, res) => {
    const result = await ProductServices.sendOrderMessage(
      req.params.orderId,
      req.session.authUser.id,
      req.body.message,
    );
    if (result.error) return res.status(403).json({ error: "Unauthorized" });
    res.json({ success: true, message: "Message sent successfully" });
  },

  getMessages: async (req, res) => {
    const result = await ProductServices.getOrderMessages(
      req.params.orderId,
      req.session.authUser.id,
    );
    if (result && result.error)
      return res.status(403).json({ error: "Unauthorized" });
    const messages = result || [];
    const userId = req.session.authUser.id;
    let messagesHtml = "";
    messages.forEach((msg) => {
      const isSent = msg.sender_id === userId;
      const messageClass = isSent ? "text-end" : "";
      const bubbleClass = isSent ? "sent" : "received";
      const d = new Date(msg.created_at);
      const formattedDate = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
      messagesHtml += `<div class="chat-message ${messageClass}"><div class="chat-bubble ${bubbleClass}"><div>${msg.message}</div><div style="font-size: 0.7rem; margin-top: 3px; opacity: 0.8;">${formattedDate}</div></div></div>`;
    });
    res.json({ success: true, messagesHtml });
  },

  rejectBidder: async (req, res) => {
    const { productId, bidderId } = req.body;
    const sellerId = req.session.authUser.id;
    const { rejectedBidderInfo, productInfo, sellerInfo } =
      await ProductServices.rejectBidder(productId, bidderId, sellerId);
    if (rejectedBidderInfo?.email && productInfo) {
      const baseUrl = `${req.protocol}://${req.get("host")}`;
      sendMail({
        to: rejectedBidderInfo.email,
        subject: `Your bid has been rejected: ${productInfo.name}`,
        html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;"><div style="background: linear-gradient(135deg, #dc3545 0%, #c82333 100%); padding: 30px; text-align: center;"><h1 style="color: white; margin: 0;">Bid Rejected</h1></div><div style="padding: 30px;"><p>Dear <strong>${rejectedBidderInfo.fullname}</strong>,</p><p>The seller has rejected your bid on: <strong>${productInfo.name}</strong></p><p><strong>Seller:</strong> ${sellerInfo?.fullname ?? "N/A"}</p><a href="${baseUrl}/" style="display: inline-block; background: #72AEC8; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">Browse Other Auctions</a></div></div>`,
      }).catch((e) => console.error("Rejection email error:", e));
    }
    res.json({ success: true, message: "Bidder rejected successfully" });
  },

  unrejectBidder: async (req, res) => {
    const { productId, bidderId } = req.body;
    const result = await ProductServices.unrejectBidder(
      productId,
      bidderId,
      req.session.authUser.id,
    );
    if (result.error === "NOT_FOUND" || result.error === "UNAUTHORIZED")
      return res.status(403).json({ error: "Unauthorized" });
    if (result.error === "INVALID_STATE")
      return res
        .status(400)
        .json({ error: "Can only unreject bidders for active auctions" });
    res.json({
      success: true,
      message: "Bidder can now bid on this product again",
    });
  },

  sellerRatings: async (req, res) => {
    const sellerId = parseInt(req.params.sellerId, 10);
    if (!sellerId) return res.redirect("/");
    const data = await ProductServices.getSellerRatingsData(sellerId);
    if (data.error === "NOT_FOUND") return res.redirect("/");
    res.render("vwProduct/seller-ratings", data);
  },

  bidderRatings: async (req, res) => {
    const bidderId = parseInt(req.params.bidderId, 10);
    if (!bidderId) return res.redirect("/");
    const data = await ProductServices.getBidderRatingsData(bidderId);
    if (data.error === "NOT_FOUND") return res.redirect("/");
    res.render("vwProduct/bidder-ratings", data);
  },
};

export default ProductController;
