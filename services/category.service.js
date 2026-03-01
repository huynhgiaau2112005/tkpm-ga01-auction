import * as categoryModel from '../models/category.model.js';

/**
 * Lấy danh sách categories với level (1: parent, 2: child)
 */
export async function getCategoriesWithLevel() {
  const categories = await categoryModel.findAll();
  return categories.map((cat) => ({
    ...cat,
    level: cat.parent_id ? 2 : 1,
  }));
}
