import express from 'express';
import multer from 'multer';
import path from 'path';
import sellerController from '../controllers/seller.controller.js';

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'public/uploads/'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  },
});
const upload = multer({ storage });

router.get('/', sellerController.dashboard);
router.get('/products', sellerController.allProducts);
router.get('/products/active', sellerController.activeProducts);
router.get('/products/pending', sellerController.pendingProducts);
router.get('/products/sold', sellerController.soldProducts);
router.get('/products/expired', sellerController.expiredProducts);
router.get('/products/add', sellerController.addProductForm);
router.post('/products/add', sellerController.addProduct);
router.post('/products/upload-thumbnail', upload.single('thumbnail'), sellerController.uploadThumbnail);
router.post('/products/upload-subimages', upload.array('images', 10), sellerController.uploadSubimages);
router.post('/products/:id/cancel', sellerController.cancelProduct);
router.post('/products/:id/rate', sellerController.rateBidder);
router.put('/products/:id/rate', sellerController.updateBidderRating);
router.post('/products/:id/append-description', sellerController.appendDescription);
router.get('/products/:id/description-updates', sellerController.getDescriptionUpdates);
router.put('/products/description-updates/:updateId', sellerController.updateDescriptionUpdate);
router.delete('/products/description-updates/:updateId', sellerController.deleteDescriptionUpdate);

export default router;
