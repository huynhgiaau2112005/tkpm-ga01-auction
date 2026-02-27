import express from "express";
import * as productModel from "../models/product.model.js";
import * as reviewModel from "../models/review.model.js";
import * as userModel from "../models/user.model.js";
import * as watchListModel from "../models/watchlist.model.js";
import * as biddingHistoryModel from "../models/biddingHistory.model.js";
import * as productCommentModel from "../models/productComment.model.js";
import * as categoryModel from "../models/category.model.js";
import * as productDescUpdateModel from "../models/productDescriptionUpdate.model.js";
import * as autoBiddingModel from "../models/autoBidding.model.js";
import * as systemSettingModel from "../models/systemSetting.model.js";
import * as rejectedBidderModel from "../models/rejectedBidder.model.js";
import * as orderModel from "../models/order.model.js";
import * as invoiceModel from "../models/invoice.model.js";
import * as orderChatModel from "../models/orderChat.model.js";
import { isAuthenticated } from "../middlewares/auth.mdw.js";
import { sendMail } from "../utils/mailer.js";
import db from "../utils/db.js";
import multer from "multer";
import path from "path";

const ProductServices = {
  getProductStatus: (productEndTime) => {
    const now = new Date();
    const endDate = new Date(productEndTime);
    let productStatus = "ACTIVE";

    if (product.is_sold === true) {
      productStatus = "SOLD";
    } else if (product.is_sold === false) {
      productStatus = "CANCELLED";
    } else if (
      (endDate <= now || product.closed_at) &&
      product.highest_bidder_id
    ) {
      productStatus = "PENDING";
    } else if (endDate <= now && !product.highest_bidder_id) {
      productStatus = "EXPIRED";
    }

    return productStatus;
  },

  getCompleteOrderData: async (productId, userId) => {
    const product = await productModel.findByProductId2(productId, userId);
    if (!product) return { error: "NOT_FOUND" };

    const productStatus = productServices.getProductStatus(product.end_at);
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
};

export default ProductServices;
