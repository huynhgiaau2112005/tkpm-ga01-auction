import express from 'express';
import AdminCategoryController from '../../controllers/admin/category.controller.js';

const router = express.Router();

router.get('/list', AdminCategoryController.list);
router.get('/detail/:id', AdminCategoryController.detail);
router.get('/add', AdminCategoryController.addForm);
router.get('/edit/:id', AdminCategoryController.editForm);
router.post('/add', AdminCategoryController.add);
router.post('/edit', AdminCategoryController.edit);
router.post('/delete', AdminCategoryController.delete);

export default router;
