import express from "express";

const router = express.Router();

router.get("/api/categories", async (req, res) => {
  try {
    const categories = await categoryModel.findAll();
    // Add level information based on parent_id
    const categoriesWithLevel = categories.map((cat) => ({
      ...cat,
      level: cat.parent_id ? 2 : 1,
    }));
    res.json({ categories: categoriesWithLevel });
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ error: "Failed to load categories" });
  }
});

export default router;
