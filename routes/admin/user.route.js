import express from 'express';
import AdminUserController from '../../controllers/admin/user.controller.js';

const router = express.Router();

router.get('/list', AdminUserController.list);
router.get('/detail/:id', AdminUserController.detail);
router.get('/add', AdminUserController.addForm);
router.post('/add', AdminUserController.add);
router.get('/edit/:id', AdminUserController.editForm);
router.post('/edit', AdminUserController.edit);
router.post('/reset-password', AdminUserController.resetPassword);
router.post('/delete', AdminUserController.delete);
router.get('/upgrade-requests', AdminUserController.upgradeRequests);
router.post('/upgrade/approve', AdminUserController.approveUpgrade);
router.post('/upgrade/reject', AdminUserController.rejectUpgrade);

export default router;
