import * as sellerService from '../services/seller.service.js';
import { sendMail } from '../utils/mailer.js';

const SellerController = {
  dashboard: async (req, res) => {
    const stats = await sellerService.getSellerStats(req.session.authUser.id);
    res.render('vwSeller/dashboard', { stats });
  },

  allProducts: async (req, res) => {
    const products = await sellerService.findAllProductsBySellerId(req.session.authUser.id);
    res.render('vwSeller/all-products', { products });
  },

  activeProducts: async (req, res) => {
    const products = await sellerService.findActiveProductsBySellerId(req.session.authUser.id);
    res.render('vwSeller/active', { products });
  },

  pendingProducts: async (req, res) => {
    const { products, stats } = await sellerService.getPendingProducts(req.session.authUser.id);
    const success_message = req.query.message === 'cancelled' ? 'Auction cancelled successfully!' : '';
    res.render('vwSeller/pending', { products, stats, success_message });
  },

  soldProducts: async (req, res) => {
    const { products, stats } = await sellerService.getSoldProductsWithReviews(req.session.authUser.id);
    res.render('vwSeller/sold-products', { products, stats });
  },

  expiredProducts: async (req, res) => {
    const products = await sellerService.getExpiredProductsWithReviews(req.session.authUser.id);
    res.render('vwSeller/expired', { products });
  },

  addProductForm: async (req, res) => {
    const success_message = req.session.success_message;
    delete req.session.success_message;
    res.render('vwSeller/add', { success_message });
  },

  addProduct: async (req, res) => {
    await sellerService.addProduct(req.session.authUser.id, req.body);
    req.session.success_message = 'Product added successfully!';
    res.redirect('/seller/products/add');
  },

  uploadThumbnail: (req, res) => {
    res.json({ success: true, file: req.file });
  },

  uploadSubimages: (req, res) => {
    res.json({ success: true, files: req.files });
  },

  cancelProduct: async (req, res) => {
    const { id } = req.params;
    const sellerId = req.session.authUser.id;
    const { reason, highest_bidder_id } = req.body;
    await sellerService.cancelProduct(id, sellerId, reason, highest_bidder_id);
    res.json({ success: true, message: 'Auction cancelled successfully' });
  },

  rateBidder: async (req, res) => {
    const { id } = req.params;
    const sellerId = req.session.authUser.id;
    const { rating, comment, highest_bidder_id } = req.body;
    if (!highest_bidder_id)
      return res.status(400).json({ success: false, message: 'No bidder to rate' });
    await sellerService.rateBidder(sellerId, id, rating, comment, highest_bidder_id);
    res.json({ success: true, message: 'Rating submitted successfully' });
  },

  updateBidderRating: async (req, res) => {
    const { id } = req.params;
    const sellerId = req.session.authUser.id;
    const { rating, comment, highest_bidder_id } = req.body;
    if (!highest_bidder_id)
      return res.status(400).json({ success: false, message: 'No bidder to rate' });
    await sellerService.updateBidderRating(sellerId, id, rating, comment, highest_bidder_id);
    res.json({ success: true, message: 'Rating updated successfully' });
  },

  appendDescription: async (req, res) => {
    const { id } = req.params;
    const sellerId = req.session.authUser.id;
    const { description } = req.body;
    if (!description || description.trim() === '')
      return res.status(400).json({ success: false, message: 'Description is required' });
    const result = await sellerService.appendDescription(sellerId, id, description);
    if (result.error === 'NOT_FOUND')
      return res.status(404).json({ success: false, message: 'Product not found' });
    if (result.error === 'FORBIDDEN')
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    const productUrl = `${req.protocol}://${req.get('host')}/products/detail?id=${id}`;
    const { notifyUsers, product } = result;
    if (notifyUsers && notifyUsers.length > 0) {
        Promise.all(
          notifyUsers.map((user) =>
            sendMail({
              to: user.email,
              subject: `[Auction Update] New description added for "${product.name}"`,
              html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <div style="background: linear-gradient(135deg, #72AEC8 0%, #5a9bb8 100%); padding: 20px; text-align: center;">
                    <h1 style="color: white; margin: 0;">Product Description Updated</h1>
                  </div>
                  <div style="padding: 20px; background: #f9f9f9;">
                    <p>Hello <strong>${user.fullname}</strong>,</p>
                    <p>The seller has added new information to the product description:</p>
                    <div style="background: white; padding: 15px; border-left: 4px solid #72AEC8; margin: 15px 0;">
                      <h3 style="margin: 0 0 10px 0; color: #333;">${product.name}</h3>
                      <p style="margin: 0; color: #666;">Current Price: <strong style="color: #72AEC8;">${new Intl.NumberFormat('en-US').format(product.current_price)} VND</strong></p>
                    </div>
                    <div style="background: #fff8e1; padding: 15px; border-radius: 5px; margin: 15px 0;">
                      <p style="margin: 0 0 10px 0; font-weight: bold; color: #f57c00;"><i>✉</i> New Description Added:</p>
                      <div style="color: #333;">${description.trim()}</div>
                    </div>
                    <p>View the product to see the full updated description:</p>
                    <a href="${productUrl}" style="display: inline-block; background: #72AEC8; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; margin: 10px 0;">View Product</a>
                    <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">
                    <p style="color: #999; font-size: 12px;">You received this email because you placed a bid or asked a question on this product.</p>
                  </div>
                </div>
              `,
            }).catch((err) => console.error('Failed to send email to', user.email, err)),
          ),
        ).catch((err) => console.error('Email notification error:', err));
    }
    res.json({ success: true, message: 'Description appended successfully' });
  },

  getDescriptionUpdates: async (req, res) => {
    const { id } = req.params;
    const result = await sellerService.getDescriptionUpdates(req.session.authUser.id, id);
    if (result.error === 'NOT_FOUND')
      return res.status(404).json({ success: false, message: 'Product not found' });
    if (result.error === 'FORBIDDEN')
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    res.json({ success: true, updates: result.updates });
  },

  updateDescriptionUpdate: async (req, res) => {
    const { updateId } = req.params;
    const { content } = req.body;
    if (!content || content.trim() === '')
      return res.status(400).json({ success: false, message: 'Content is required' });
    const result = await sellerService.updateDescriptionUpdate(req.session.authUser.id, updateId, content);
    if (result.error === 'NOT_FOUND')
      return res.status(404).json({ success: false, message: 'Update not found' });
    if (result.error === 'FORBIDDEN')
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    res.json({ success: true, message: 'Update saved successfully' });
  },

  deleteDescriptionUpdate: async (req, res) => {
    const { updateId } = req.params;
    const result = await sellerService.deleteDescriptionUpdate(req.session.authUser.id, updateId);
    if (result.error === 'NOT_FOUND')
      return res.status(404).json({ success: false, message: 'Update not found' });
    if (result.error === 'FORBIDDEN')
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    res.json({ success: true, message: 'Update deleted successfully' });
  },
};

export default SellerController;
