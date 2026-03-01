import express from 'express';
import categoryController from '../controllers/category.controller.js';

const router = express.Router();

router.get('/api/categories', categoryController.getCategoriesApi);

export default router;
