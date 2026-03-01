import express from 'express';
import AdminSystemController from '../../controllers/admin/system.controller.js';

const router = express.Router();

router.get('/settings', AdminSystemController.settingsForm);
router.post('/settings', AdminSystemController.updateSettings);

export default router;
