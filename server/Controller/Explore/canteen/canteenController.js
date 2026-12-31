const db = require('../../../Config/mysqlDb');
const itemsCRUD = require('../../../Services/itemsServices/itemsCRUD');
const canteenHelper = require('../../../Services/Helper/GetCanteenId');
const { getOrSetCache } = require('../../../Config/redis');
const { sendSuccess, sendError } = require('../../../utils/apiResponse');

async function getCanteens(req, res) {
  try {
    const data = await getOrSetCache('explore:canteens:all', 600, async () => {
      const canteens = await canteenHelper.getIds();
      const canteenPromises = canteens.map(async (cid) => {
        return await itemsCRUD.getCanteenDataById(cid);
      });
      const results = await Promise.all(canteenPromises);
      return results.filter(Boolean);
    });
    return sendSuccess(res, data || [], 'Canteens Fetched Successfully');
  } catch (err) {
    console.error('getCanteens error:', err);
    return sendError(res, 'Internal Server Error.', 500, -1);
  }
}

async function getCanteenById(req, res) {
  const canteenId = req.params.canteen_id;

  if (!canteenId) {
    return sendError(res, 'Canteen Id is required.', 400, 0);
  }

  try {
    const canteen = await getOrSetCache(`explore:canteen:${canteenId}`, 300, async () => {
      const canteens = await canteenHelper.getIds();
      if (!canteens.includes(Number(canteenId))) {
        return null;
      }
      return await itemsCRUD.getCanteenDataById(canteenId);
    });

    if (!canteen) {
      return sendError(res, 'Canteen not found.', 404, 0);
    }

    return sendSuccess(res, canteen, 'Canteen data fetched Successfully.');
  } catch (err) {
    console.error('getCanteenById error:', err);
    return sendError(res, 'Internal Server error.', 500, -1);
  }
}

async function getAllCategories(req, res) {
  try {
    const categories = await getOrSetCache('explore:categories:all', 3600, async () => {
      return await itemsCRUD.getAllCategories();
    });
    return sendSuccess(res, categories || [], 'Categories fetched successfully.');
  } catch (err) {
    console.error('getAllCategories error:', err);
    return sendError(res, 'Internal Server Error.', 500, -1);
  }
}

async function getCanteenCategories(req, res) {
  const canteenId = req.params.canteen_id;

  if (!canteenId) {
    return res.status(400).json({ code: 0, message: 'Canteen Id is required.' });
  }

  try {
    const categories = await getOrSetCache(`explore:canteen:${canteenId}:categories`, 600, async () => {
      return await itemsCRUD.getCategoryCanteen(canteenId);
    });
    return res.json({ code: 1, message: 'Categories fetched successfully.', data: categories || [] });
  } catch (err) {
    console.error('getCanteenCategories error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error.' });
  }
}

module.exports = {
  getCanteens,
  getCanteenById,
  getAllCategories,
  getCanteenCategories,
};
