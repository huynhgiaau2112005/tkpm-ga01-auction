import express from 'express';
import passport from '../utils/passport.js';
import { isAuthenticated } from '../middlewares/auth.mdw.js';
import AccountController from '../controllers/account.controller.js';

const router = express.Router();

router.get('/ratings', isAuthenticated, AccountController.ratings);
router.get('/signup', AccountController.signupForm);
router.get('/signin', AccountController.signin);
router.get('/verify-email', AccountController.verifyEmailForm);
router.get('/forgot-password', AccountController.forgotPasswordForm);

router.post('/forgot-password', AccountController.forgotPassword);
router.post('/verify-forgot-password-otp', AccountController.verifyForgotPasswordOtp);
router.post('/resend-forgot-password-otp', AccountController.resendForgotPasswordOtp);
router.post('/reset-password', AccountController.resetPassword);
router.post('/signin', AccountController.signinPost);
router.post('/signup', AccountController.signupPost);
router.post('/verify-email', AccountController.verifyEmailPost);
router.post('/resend-otp', AccountController.resendOtp);

router.get('/profile', isAuthenticated, AccountController.profile);
router.put('/profile', isAuthenticated, AccountController.updateProfile);
router.post('/logout', isAuthenticated, AccountController.logout);

router.get('/request-upgrade', isAuthenticated, AccountController.requestUpgradeForm);
router.post('/request-upgrade', isAuthenticated, AccountController.requestUpgrade);

router.get('/watchlist', isAuthenticated, AccountController.watchlist);
router.get('/bidding', isAuthenticated, AccountController.bidding);
router.get('/auctions', isAuthenticated, AccountController.auctions);
router.post('/won-auctions/:productId/rate-seller', isAuthenticated, AccountController.rateSeller);
router.put('/won-auctions/:productId/rate-seller', isAuthenticated, AccountController.updateRateSeller);

router.get('/seller/products', isAuthenticated, AccountController.myProducts);
router.get('/seller/sold-products', isAuthenticated, AccountController.soldProducts);

router.get('/auth/google', AccountController.googleAuth);
router.get('/auth/google/callback', passport.authenticate('google', { failureRedirect: '/account/signin' }), AccountController.googleCallback);
router.get('/auth/facebook', AccountController.facebookAuth);
router.get('/auth/facebook/callback', passport.authenticate('facebook', { failureRedirect: '/account/signin' }), AccountController.facebookCallback);
router.get('/auth/github', AccountController.githubAuth);
router.get('/auth/github/callback', passport.authenticate('github', { failureRedirect: '/account/signin' }), AccountController.githubCallback);

export default router;
