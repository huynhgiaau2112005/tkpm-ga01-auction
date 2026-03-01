import express from 'express';
import multer from 'multer';
import AdminProductController from '../../controllers/admin/product.controller.js';

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'public/uploads/'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  },
});
const upload = multer({ storage });

router.get('/list', AdminProductController.list);
router.get('/add', AdminProductController.addForm);
router.post('/add', AdminProductController.add);
router.get('/detail/:id', AdminProductController.detail);
router.get('/edit/:id', AdminProductController.editForm);
router.post('/edit', AdminProductController.edit);
router.post('/delete', AdminProductController.delete);
router.post('/upload-thumbnail', upload.single('thumbnail'), AdminProductController.uploadThumbnail);
router.post('/upload-subimages', upload.array('images', 10), AdminProductController.uploadSubimages);

export default router;
