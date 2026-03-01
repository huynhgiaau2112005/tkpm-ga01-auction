import * as adminProductService from '../../services/admin/product.service.js';

const AdminProductController = {
  list: async (req, res) => {
    const products = await adminProductService.findAll();
    const success_message = req.session.success_message;
    const error_message = req.session.error_message;
    delete req.session.success_message;
    delete req.session.error_message;
    const filteredProducts = products.map((p) => ({
      id: p.id,
      name: p.name,
      seller_name: p.seller_name,
      current_price: p.current_price,
      highest_bidder_name: p.highest_bidder_name,
    }));
    res.render('vwAdmin/product/list', {
      products: filteredProducts,
      empty: products.length === 0,
      success_message,
      error_message,
    });
  },

  addForm: async (req, res) => {
    const sellers = await adminProductService.findUsersByRole('seller');
    res.render('vwAdmin/product/add', { sellers });
  },

  add: async (req, res) => {
    await adminProductService.addProduct(req.body);
    res.redirect('/admin/products/list');
  },

  detail: async (req, res) => {
    const product = await adminProductService.findByProductIdForAdmin(req.params.id);
    const success_message = req.session.success_message;
    const error_message = req.session.error_message;
    delete req.session.success_message;
    delete req.session.error_message;
    res.render('vwAdmin/product/detail', { product });
  },

  editForm: async (req, res) => {
    const product = await adminProductService.findByProductIdForAdmin(req.params.id);
    const sellers = await adminProductService.findUsersByRole('seller');
    res.render('vwAdmin/product/edit', { product, sellers });
  },

  edit: async (req, res) => {
    await adminProductService.updateProduct(req.body.id, req.body);
    req.session.success_message = 'Product updated successfully!';
    res.redirect('/admin/products/list');
  },

  delete: async (req, res) => {
    await adminProductService.deleteProduct(req.body.id);
    req.session.success_message = 'Product deleted successfully!';
    res.redirect('/admin/products/list');
  },

  uploadThumbnail: (req, res) => res.json({ success: true, file: req.file }),
  uploadSubimages: (req, res) => res.json({ success: true, files: req.files }),
};

export default AdminProductController;
