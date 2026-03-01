import express from 'express';
import AdminAccountController from '../../controllers/admin/account.controller.js';

const router = express.Router();

router.get('/profile', AdminAccountController.profile);

export default router;
