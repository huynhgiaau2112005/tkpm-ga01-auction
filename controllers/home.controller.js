import * as homeService from '../services/home.service.js';

const HomeController = {
  index: async (req, res) => {
    const { topEnding, topBids, topPrice } = await homeService.getHomeData();
    res.render('home', {
      topEndingProducts: topEnding,
      topBidsProducts: topBids,
      topPriceProducts: topPrice,
    });
  },
};

export default HomeController;
