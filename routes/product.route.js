import express from "express";
import path from "path";
import multer from "multer";
import { isAuthenticated } from "../middlewares/auth.mdw.js";
import productController from "../controllers/product.controller.js";

const router = express.Router();

router.get("/category", productController.getCategoryPage);
router.get("/search", productController.getSearchPage);
router.get("/detail", productController.getDetail);
router.get("/bidding-history", isAuthenticated, productController.getBiddingHistory);

router.post("/watchlist", isAuthenticated, productController.addWatchlist);
router.delete("/watchlist", isAuthenticated, productController.removeWatchlist);
router.post("/bid", isAuthenticated, productController.postBid);
router.post("/comment", isAuthenticated, productController.postComment);

router.get("/bid-history/:productId", productController.getBidHistory);

router.get("/complete-order", isAuthenticated, productController.completeOrder);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "public/uploads/"),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) return cb(null, true);
    cb(new Error("Chỉ chấp nhận file ảnh (jpg, png, gif)!"));
  },
});

router.post("/order/upload-images", isAuthenticated, upload.array("images", 5), productController.uploadImage);

router.post("/order/:orderId/submit-payment", isAuthenticated, productController.submitPayment);
router.post("/order/:orderId/confirm-payment", isAuthenticated, productController.confirmPayment);
router.post("/order/:orderId/submit-shipping", isAuthenticated, productController.submitShipping);
router.post("/order/:orderId/confirm-delivery", isAuthenticated, productController.confirmDelivery);
router.post("/order/:orderId/submit-rating", isAuthenticated, productController.submitRating);
router.post("/order/:orderId/complete-transaction", isAuthenticated, productController.completeTransaction);
router.post("/order/:orderId/send-message", isAuthenticated, productController.sendMessage);
router.get("/order/:orderId/messages", isAuthenticated, productController.getMessages);

router.post("/reject-bidder", isAuthenticated, productController.rejectBidder);
router.post("/unreject-bidder", isAuthenticated, productController.unrejectBidder);

router.post("/buy-now", isAuthenticated, productController.buyNow);

router.get("/seller/:sellerId/ratings", productController.sellerRatings);
router.get("/bidder/:bidderId/ratings", productController.bidderRatings);

export default router;
