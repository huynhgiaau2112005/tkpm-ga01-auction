import bcrypt from 'bcryptjs';
import passport from '../utils/passport.js';
import * as accountService from '../services/account.service.js';
import * as userModel from '../models/user.model.js';
import { sendMail } from '../utils/mailer.js';

const AccountController = {
  signin: (req, res) => {
    const success_message = req.session.success_message;
    delete req.session.success_message;
    res.render('vwAccount/auth/signin', { success_message });
  },

  signupForm: (req, res) => {
    res.render('vwAccount/auth/signup', {
      recaptchaSiteKey: process.env.RECAPTCHA_SITE_KEY,
    });
  },

  verifyEmailForm: (req, res) => {
    const { email } = req.query;
    if (!email) return res.redirect('/account/signin');
    res.render('vwAccount/auth/verify-otp', {
      email,
      info_message: 'We have sent an OTP to your email. Please enter it below to verify your account.',
    });
  },

  forgotPasswordForm: (req, res) => {
    res.render('vwAccount/auth/forgot-password');
  },

  forgotPassword: async (req, res) => {
    const { email } = req.body;
    const result = await accountService.forgotPasswordSendOtp(email);
    if (result.error === 'NOT_FOUND') {
      return res.render('vwAccount/auth/forgot-password', { error_message: 'Email not found.' });
    }
    await sendMail({
      to: email,
      subject: 'Password Reset for Your Online Auction Account',
      html: `
        <p>Hi ${result.user.fullname},</p>
        <p>Your OTP code for password reset is: <strong>${result.otp}</strong></p>
        <p>This code will expire in 15 minutes.</p>
      `,
    });
    res.render('vwAccount/auth/verify-forgot-password-otp', { email });
  },

  verifyForgotPasswordOtp: async (req, res) => {
    const { email, otp } = req.body;
    const user = await userModel.findByEmail(email);
    const otpRecord = user && (await accountService.findValidOtp({
      user_id: user.id,
      otp_code: otp,
      purpose: 'reset_password',
    }));
    if (!otpRecord) {
      return res.render('vwAccount/auth/verify-forgot-password-otp', {
        email,
        error_message: 'Invalid or expired OTP.',
      });
    }
    await accountService.markOtpUsed(otpRecord.id);
    res.render('vwAccount/auth/reset-password', { email });
  },

  resendForgotPasswordOtp: async (req, res) => {
    const { email } = req.body;
    const user = await userModel.findByEmail(email);
    if (!user) {
      return res.render('vwAccount/auth/verify-forgot-password-otp', {
        email,
        error_message: 'User not found.',
      });
    }
    const otp = accountService.generateOtp();
    await accountService.createOtp(user.id, otp, 'reset_password');
    await sendMail({
      to: email,
      subject: 'New OTP for Password Reset',
      html: `
        <p>Hi ${user.fullname},</p>
        <p>Your new OTP code for password reset is: <strong>${otp}</strong></p>
        <p>This code will expire in 15 minutes.</p>
      `,
    });
    res.render('vwAccount/auth/verify-forgot-password-otp', {
      email,
      info_message: 'We have sent a new OTP to your email. Please check your inbox.',
    });
  },

  resetPassword: async (req, res) => {
    const { email, new_password, confirm_new_password } = req.body;
    if (new_password !== confirm_new_password) {
      return res.render('vwAccount/auth/reset-password', {
        email,
        error_message: 'Passwords do not match.',
      });
    }
    const result = await accountService.resetPassword(email, new_password);
    if (result.error === 'NOT_FOUND') {
      return res.render('vwAccount/auth/reset-password', {
        email,
        error_message: 'User not found.',
      });
    }
    res.render('vwAccount/auth/signin', {
      success_message: 'Your password has been reset. You can sign in now.',
    });
  },

  signinPost: async (req, res) => {
    const { email, password } = req.body;
    const result = await accountService.signinCheck(email, password);
    if (result.error === 'INVALID') {
      return res.render('vwAccount/auth/signin', {
        error_message: 'Invalid email or password',
        old: { email },
      });
    }
    if (result.needVerify) {
      const otp = accountService.generateOtp();
      await accountService.createOtp(result.user.id, otp, 'verify_email');
      await sendMail({
        to: email,
        subject: 'Verify your Online Auction account',
        html: `
          <p>Hi ${result.user.fullname},</p>
          <p>Your OTP code is: <strong>${otp}</strong></p>
          <p>This code will expire in 15 minutes.</p>
        `,
      });
      return res.redirect(`/account/verify-email?email=${encodeURIComponent(email)}`);
    }
    req.session.isAuthenticated = true;
    req.session.authUser = result.user;
    const returnUrl = req.session.returnUrl || '/';
    delete req.session.returnUrl;
    res.redirect(returnUrl);
  },

  signupPost: async (req, res) => {
    const recaptchaResponse = req.body['g-recaptcha-response'];
    const errors = {};
    const old = { fullname: req.body.fullname, email: req.body.email, address: req.body.address };
    const recaptchaSiteKey = process.env.RECAPTCHA_SITE_KEY;

    if (!recaptchaResponse) {
      errors.captcha = 'Please check the captcha box.';
    } else {
      const verifyUrl = `https://www.google.com/recaptcha/api/siteverify?secret=${process.env.RECAPTCHA_SECRET}&response=${recaptchaResponse}`;
      const response = await fetch(verifyUrl, { method: 'POST' });
      const data = await response.json();
      if (!data.success) errors.captcha = 'Captcha verification failed. Please try again.';
    }

    const signupResult = await accountService.signupValidateAndCreate(req.body);
    if (signupResult.errors) {
      Object.assign(errors, signupResult.errors);
      return res.render('vwAccount/auth/signup', {
        errors,
        old: signupResult.old || old,
        error_message: 'Please correct the errors below.',
        recaptchaSiteKey,
      });
    }
    if (Object.keys(errors).length > 0) {
      return res.render('vwAccount/auth/signup', {
        errors,
        old,
        error_message: 'Please correct the errors below.',
        recaptchaSiteKey,
      });
    }

    const { user: newUser } = signupResult;
    const otp = accountService.generateOtp();
    await accountService.createOtp(newUser.id, otp, 'verify_email');
    const verifyUrl = `${process.env.APP_BASE_URL}/account/verify-email?email=${encodeURIComponent(newUser.email)}`;
    await sendMail({
      to: newUser.email,
      subject: 'Verify your Online Auction account',
      html: `
        <p>Hi ${newUser.fullname},</p>
        <p>Thank you for registering at Online Auction.</p>
        <p>Your OTP code is: <strong>${otp}</strong></p>
        <p>This code will expire in 15 minutes.</p>
        <p>You can enter this code on the verification page, or click the link below:</p>
        <p><a href="${verifyUrl}">Verify your email</a></p>
        <p>If you did not register, please ignore this email.</p>
      `,
    });
    res.redirect(`/account/verify-email?email=${encodeURIComponent(newUser.email)}`);
  },

  verifyEmailPost: async (req, res) => {
    const { email, otp } = req.body;
    const result = await accountService.verifyEmailOtp(email, otp);
    if (result.error === 'USER_NOT_FOUND') {
      return res.render('vwAccount/auth/verify-otp', { email, error_message: 'User not found.' });
    }
    if (result.error === 'INVALID_OTP') {
      return res.render('vwAccount/auth/verify-otp', { email, error_message: 'Invalid or expired OTP.' });
    }
    req.session.success_message = 'Your email has been verified. You can sign in now.';
    res.redirect('/account/signin');
  },

  resendOtp: async (req, res) => {
    const { email } = req.body;
    const user = await userModel.findByEmail(email);
    if (!user) {
      return res.render('vwAccount/auth/verify-otp', { email, error_message: 'User not found.' });
    }
    if (user.email_verified) {
      return res.render('vwAccount/auth/signin', {
        success_message: 'Your email is already verified. Please sign in.',
      });
    }
    const otp = accountService.generateOtp();
    await accountService.createOtp(user.id, otp, 'verify_email');
    await sendMail({
      to: email,
      subject: 'New OTP for email verification',
      html: `
        <p>Hi ${user.fullname},</p>
        <p>Your new OTP code is: <strong>${otp}</strong></p>
        <p>This code will expire in 15 minutes.</p>
      `,
    });
    res.render('vwAccount/auth/verify-otp', {
      email,
      info_message: 'We have sent a new OTP to your email. Please check your inbox.',
    });
  },

  ratings: async (req, res) => {
    const data = await accountService.getRatingsData(req.session.authUser.id);
    res.render('vwAccount/rating', { activeSection: 'ratings', ...data });
  },

  profile: async (req, res) => {
    const user = await accountService.getProfile(req.session.authUser.id);
    let success_message = null;
    if (req.query.success === 'true') success_message = 'Profile updated successfully.';
    if (req.query['send-request-upgrade'] === 'true') success_message = 'Your upgrade request has been sent successfully.';
    res.render('vwAccount/profile', { user, success_message });
  },

  updateProfile: async (req, res) => {
    const { email, fullname, address, date_of_birth, old_password, new_password, confirm_new_password } = req.body;
    const currentUserId = req.session.authUser.id;
    const currentUser = await accountService.getProfile(currentUserId);

    if (!currentUser.oauth_provider) {
      if (!old_password || !bcrypt.compareSync(old_password, currentUser.password_hash)) {
        return res.render('vwAccount/profile', { user: currentUser, err_message: 'Password is incorrect!' });
      }
    }
    if (email !== currentUser.email) {
      const existingUser = await accountService.findUserByEmail(email);
      if (existingUser) {
        return res.render('vwAccount/profile', { user: currentUser, err_message: 'Email is already in use by another user.' });
      }
    }
    if (!currentUser.oauth_provider && new_password) {
      if (new_password !== confirm_new_password) {
        return res.render('vwAccount/profile', { user: currentUser, err_message: 'New passwords do not match.' });
      }
    }

    const entity = {
      email,
      fullname,
      address: address || currentUser.address,
      date_of_birth: date_of_birth ? new Date(date_of_birth) : currentUser.date_of_birth,
    };
    if (!currentUser.oauth_provider) {
      entity.password_hash = new_password ? bcrypt.hashSync(new_password, 10) : currentUser.password_hash;
    }
    const updatedUser = await accountService.updateProfile(currentUserId, entity);
    if (updatedUser) {
      delete updatedUser.password_hash;
      req.session.authUser = updatedUser;
    }
    res.redirect('/account/profile?success=true');
  },

  logout: (req, res) => {
    req.session.isAuthenticated = false;
    delete req.session.authUser;
    res.redirect('/');
  },

  requestUpgradeForm: async (req, res) => {
    const upgrade_request = await accountService.getUpgradeRequest(req.session.authUser.id);
    res.render('vwAccount/request-upgrade', { upgrade_request });
  },

  requestUpgrade: async (req, res) => {
    await accountService.submitUpgradeRequest(req.session.authUser.id);
    res.redirect('/account/profile?send-request-upgrade=true');
  },

  watchlist: async (req, res) => {
    const limit = 3;
    const page = parseInt(req.query.page) || 1;
    const data = await accountService.getWatchlistPage(req.session.authUser.id, page, limit);
    res.render('vwAccount/watchlist', data);
  },

  bidding: async (req, res) => {
    const products = await accountService.getBiddingProducts(req.session.authUser.id);
    res.render('vwAccount/bidding-products', { activeSection: 'bidding', products });
  },

  auctions: async (req, res) => {
    const products = await accountService.getWonAuctionsWithRatings(req.session.authUser.id);
    res.render('vwAccount/won-auctions', { activeSection: 'auctions', products });
  },

  rateSeller: async (req, res) => {
    const currentUserId = req.session.authUser.id;
    const productId = req.params.productId;
    const { seller_id, rating, comment } = req.body;
    await accountService.rateSeller(currentUserId, productId, seller_id, rating, comment);
    res.json({ success: true });
  },

  updateRateSeller: async (req, res) => {
    const currentUserId = req.session.authUser.id;
    const productId = req.params.productId;
    const { rating, comment } = req.body;
    await accountService.updateRateSeller(currentUserId, productId, rating, comment);
    res.json({ success: true });
  },

  myProducts: (req, res) => res.render('vwAccount/my-products'),
  soldProducts: (req, res) => res.render('vwAccount/sold-products'),

  googleAuth: passport.authenticate('google', { scope: ['profile', 'email'] }),
  googleCallback: (req, res) => {
    req.session.authUser = req.user;
    req.session.isAuthenticated = true;
    res.redirect('/');
  },
  facebookAuth: passport.authenticate('facebook', { scope: ['public_profile'] }),
  facebookCallback: (req, res) => {
    req.session.authUser = req.user;
    req.session.isAuthenticated = true;
    res.redirect('/');
  },
  githubAuth: passport.authenticate('github', { scope: ['user:email'] }),
  githubCallback: (req, res) => {
    req.session.authUser = req.user;
    req.session.isAuthenticated = true;
    res.redirect('/');
  },
};

export default AccountController;
