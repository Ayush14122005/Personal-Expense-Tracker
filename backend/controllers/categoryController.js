const asyncHandler = require('../utils/asyncHandler');
const categoryService = require('../services/categoryService');

const listCategories = asyncHandler(async (req, res) => {
  const categories = await categoryService.listCategories(req.user.userId, req.query);
  res.status(200).json({
    success: true,
    data: categories,
  });
});

const createCategory = asyncHandler(async (req, res) => {
  const created = await categoryService.createCategory(req.user.userId, req.body);
  res.status(201).json({
    success: true,
    message: 'Category created successfully.',
    data: created,
  });
});

const updateCategory = asyncHandler(async (req, res) => {
  const updated = await categoryService.updateCategory(req.user.userId, req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Category updated successfully.',
    data: updated,
  });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const result = await categoryService.deleteCategory(req.user.userId, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Category deleted successfully.',
    data: result,
  });
});

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
