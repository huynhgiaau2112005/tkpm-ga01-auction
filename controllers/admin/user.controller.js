import * as userService from '../../services/admin/user.service.js';
import { sendMail } from '../../utils/mailer.js';

const AdminUserController = {
  list: async (req, res) => {
    const users = await userService.loadAllUsers();
    const success_message = req.session.success_message;
    const error_message = req.session.error_message;
    delete req.session.success_message;
    delete req.session.error_message;
    res.render('vwAdmin/users/list', {
      users,
      empty: users.length === 0,
      success_message,
      error_message,
    });
  },

  detail: async (req, res) => {
    const user = await userService.findUserById(req.params.id);
    res.render('vwAdmin/users/detail', { user });
  },

  addForm: (req, res) => res.render('vwAdmin/users/add'),

  add: async (req, res) => {
    await userService.addUser(req.body);
    req.session.success_message = 'User added successfully!';
    res.redirect('/admin/users/list');
  },

  editForm: async (req, res) => {
    const user = await userService.findUserById(req.params.id);
    const error_message = req.session.error_message;
    delete req.session.error_message;
    res.render('vwAdmin/users/edit', { user, error_message });
  },

  edit: async (req, res) => {
    await userService.updateUser(req.body.id, req.body);
    req.session.success_message = 'User updated successfully!';
    res.redirect('/admin/users/list');
  },

  resetPassword: async (req, res) => {
    const { id } = req.body;
    const { user, defaultPassword } = await userService.resetPassword(id);
    if (user && user.email) {
      await sendMail({
        to: user.email,
        subject: 'Your Password Has Been Reset - Online Auction',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Password Reset Notification</h2>
            <p>Dear <strong>${user.fullname}</strong>,</p>
            <p>Your account password has been reset by an administrator.</p>
            <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
              <p style="margin: 0;"><strong>Your new temporary password:</strong></p>
              <p style="font-size: 24px; color: #e74c3c; margin: 10px 0; font-weight: bold;">${defaultPassword}</p>
            </div>
            <p style="color: #e74c3c;"><strong>Important:</strong> Please log in and change your password immediately for security purposes.</p>
            <p>If you did not request this password reset, please contact our support team immediately.</p>
            <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="color: #888; font-size: 12px;">This is an automated message from Online Auction. Please do not reply to this email.</p>
          </div>
        `,
      });
    }
    req.session.success_message = `Password of ${user.fullname} reset successfully to default: 123`;
    res.redirect('/admin/users/list');
  },

  delete: async (req, res) => {
    await userService.deleteUser(req.body.id);
    req.session.success_message = 'User deleted successfully!';
    res.redirect('/admin/users/list');
  },

  upgradeRequests: async (req, res) => {
    const requests = await userService.loadAllUpgradeRequests();
    res.render('vwAdmin/users/upgradeRequests', { requests });
  },

  approveUpgrade: async (req, res) => {
    await userService.approveUpgrade(req.body.id, req.body.bidder_id);
    res.redirect('/admin/users/upgrade-requests');
  },

  rejectUpgrade: async (req, res) => {
    await userService.rejectUpgrade(req.body.id, req.body.admin_note);
    res.redirect('/admin/users/upgrade-requests');
  },
};

export default AdminUserController;
