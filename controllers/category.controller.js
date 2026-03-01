import * as categoryService from '../services/category.service.js';

const CategoryController = {
  getCategoriesApi: async (req, res) => {
    const categoriesWithLevel = await categoryService.getCategoriesWithLevel();
    res.json({ categories: categoriesWithLevel });
  },
};

export default CategoryController;
