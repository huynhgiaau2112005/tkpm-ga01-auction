import * as categoryModel from '../../models/category.model.js';

export async function findAll() {
  return categoryModel.findAll();
}

export async function findByCategoryId(id) {
  return categoryModel.findByCategoryId(id);
}

export async function findLevel1Categories() {
  return categoryModel.findLevel1Categories();
}

export async function createCategory(body) {
  const { name, parent_id } = body;
  return categoryModel.createCategory({ name, parent_id: parent_id || null });
}

export async function updateCategory(id, body) {
  const { name, parent_id } = body;
  return categoryModel.updateCategory(id, { name, parent_id: parent_id || null });
}

export async function deleteCategory(id) {
  return categoryModel.deleteCategory(id);
}

export async function isCategoryHasProducts(id) {
  return categoryModel.isCategoryHasProducts(id);
}
