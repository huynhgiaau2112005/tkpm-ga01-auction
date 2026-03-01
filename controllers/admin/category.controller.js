import * as adminCategoryService from '../../services/admin/category.service.js';

const AdminCategoryController = {
  list: async (req, res) => {
    const categories = await adminCategoryService.findAll();
    const success_message = req.session.success_message;
    const error_message = req.session.error_message;
    delete req.session.success_message;
    delete req.session.error_message;
    res.render('vwAdmin/category/list', {
      categories,
      empty: categories.length === 0,
      success_message,
      error_message,
    });
  },

  detail: async (req, res) => {
    const category = await adminCategoryService.findByCategoryId(req.params.id);
    res.render('vwAdmin/category/detail', { category });
  },

  addForm: async (req, res) => {
    const parentCategories = await adminCategoryService.findLevel1Categories();
    res.render('vwAdmin/category/add', { parentCategories });
  },

  editForm: async (req, res) => {
    const category = await adminCategoryService.findByCategoryId(req.params.id);
    const parentCategories = await adminCategoryService.findLevel1Categories();
    res.render('vwAdmin/category/edit', { category, parentCategories });
  },

  add: async (req, res) => {
    await adminCategoryService.createCategory(req.body);
    req.session.success_message = 'Category added successfully!';
    res.redirect('/admin/categories/list');
  },

  edit: async (req, res) => {
    await adminCategoryService.updateCategory(req.body.id, req.body);
    req.session.success_message = 'Category updated successfully!';
    res.redirect('/admin/categories/list');
  },

  delete: async (req, res) => {
    const hasProducts = await adminCategoryService.isCategoryHasProducts(req.body.id);
    if (hasProducts) {
      req.session.error_message = 'Cannot delete category that has associated products.';
      return res.redirect('/admin/categories/list');
    }
    await adminCategoryService.deleteCategory(req.body.id);
    req.session.success_message = 'Category deleted successfully!';
    res.redirect('/admin/categories/list');
  },
};

export default AdminCategoryController;
