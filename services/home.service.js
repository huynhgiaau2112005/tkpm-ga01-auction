import * as productModel from '../models/product.model.js';

/**
 * Lấy dữ liệu trang chủ: top ending, top bids, top price
 */
export async function getHomeData() {
  const [topEnding, topBids, topPrice] = await Promise.all([
    productModel.findTopEnding(),
    productModel.findTopBids(),
    productModel.findTopPrice(),
  ]);
  return { topEnding, topBids, topPrice };
}
