import path from 'path';
import fs from 'fs';
import * as productModel from '../../models/product.model.js';
import * as userModel from '../../models/user.model.js';

export async function findAll() {
  return productModel.findAll();
}

export async function findUsersByRole(role) {
  return userModel.findUsersByRole(role);
}

export async function addProduct(body) {
  const product = body;
  const productData = {
    seller_id: product.seller_id,
    category_id: product.category_id,
    name: product.name,
    starting_price: product.start_price.replace(/,/g, ''),
    step_price: product.step_price.replace(/,/g, ''),
    buy_now_price: product.buy_now_price !== '' ? product.buy_now_price.replace(/,/g, '') : null,
    created_at: product.created_at,
    end_at: product.end_date,
    auto_extend: product.auto_extend === '1',
    thumbnail: null,
    description: product.description,
    highest_bidder_id: null,
    current_price: product.start_price.replace(/,/g, ''),
    is_sold: null,
    closed_at: null,
    allow_unrated_bidder: product.allow_new_bidders === '1',
  };
  const returnedID = await productModel.addProduct(productData);
  const dirPath = path.join('public', 'images', 'products').replace(/\\/g, '/');
  const imgs = JSON.parse(product.imgs_list);

  const mainPath = path.join(dirPath, `p${returnedID[0].id}_thumb.jpg`).replace(/\\/g, '/');
  const oldMainPath = path.join('public', 'uploads', path.basename(product.thumbnail)).replace(/\\/g, '/');
  const savedMainPath = '/' + path.join('images', 'products', `p${returnedID[0].id}_thumb.jpg`).replace(/\\/g, '/');
  fs.renameSync(oldMainPath, mainPath);
  await productModel.updateProductThumbnail(returnedID[0].id, savedMainPath);

  let i = 1;
  const newImgPaths = [];
  for (const imgPath of imgs) {
    const oldPath = path.join('public', 'uploads', path.basename(imgPath)).replace(/\\/g, '/');
    const newPath = path.join(dirPath, `p${returnedID[0].id}_${i}.jpg`).replace(/\\/g, '/');
    const savedPath = '/' + path.join('images', 'products', `p${returnedID[0].id}_${i}.jpg`).replace(/\\/g, '/');
    fs.renameSync(oldPath, newPath);
    newImgPaths.push({ product_id: returnedID[0].id, img_link: savedPath });
    i++;
  }
  await productModel.addProductImages(newImgPaths);
  return returnedID[0].id;
}

export async function findByProductIdForAdmin(id) {
  return productModel.findByProductIdForAdmin(id);
}

export async function updateProduct(id, body) {
  return productModel.updateProduct(id, body);
}

export async function deleteProduct(id) {
  return productModel.deleteProduct(id);
}
