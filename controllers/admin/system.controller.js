import * as adminSystemService from '../../services/admin/system.service.js';

const AdminSystemController = {
  settingsForm: async (req, res) => {
    const settings = await adminSystemService.getSettings();
    res.render('vwAdmin/system/setting', {
      settings,
      success_message: req.query.success,
    });
  },

  updateSettings: async (req, res) => {
    await adminSystemService.updateSettings(req.body);
    res.redirect('/admin/system/settings?success=Settings updated successfully');
  },
};

export default AdminSystemController;
