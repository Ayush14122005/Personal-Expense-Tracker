const categoryModel = require('../models/categoryModel');
const ApiError = require('../utils/ApiError');
const {
  parsePositiveInt,
  parseNonEmptyString,
  parseOptionalString,
  parseTransactionType,
} = require('../utils/validators');

async function listCategories(userId, query = {}) {
  const type = typeof query === 'string' ? query : query?.type || null;
  const search = typeof query === 'object' && query?.search ? String(query.search).trim() : null;
  const parsedType = parseTransactionType(type, false);
  return categoryModel.findAllForUser(userId, parsedType, search);
}

async function createCategory(userId, body) {
  const categoryName = parseNonEmptyString(body.categoryName, 'categoryName', 100);
  const categoryType = parseTransactionType(body.categoryType || body.type, true);
  const description = parseOptionalString(body.description, 255);

  if (typeof categoryModel.findDuplicateInScope === 'function') {
    const duplicate = await categoryModel.findDuplicateInScope(userId, categoryName, categoryType);
    if (duplicate) {
      throw new ApiError(409, `A ${categoryType.toLowerCase()} category named '${categoryName}' already exists.`);
    }
  }

  return categoryModel.create({
    userId,
    categoryName,
    categoryType,
    description,
  });
}

async function updateCategory(userId, idParam, body) {
  const categoryId = parsePositiveInt(idParam, 'categoryId');
  const existing = await categoryModel.findAccessibleById(categoryId, userId);

  if (!existing) {
    throw new ApiError(404, 'Category not found.');
  }
  if (existing.isDefault || existing.userId !== userId) {
    throw new ApiError(403, "Default or other users' categories cannot be modified.");
  }

  const categoryName = parseNonEmptyString(
    body.categoryName !== undefined ? body.categoryName : existing.categoryName,
    'categoryName',
    100
  );
  const categoryType = parseTransactionType(
    body.categoryType || body.type || existing.categoryType,
    true
  );
  const description =
    body.description !== undefined
      ? parseOptionalString(body.description, 255)
      : existing.description || null;

  if (existing.transactionCount > 0 && categoryType !== existing.categoryType) {
    throw new ApiError(
      400,
      'Cannot change category type because existing transactions reference this category.'
    );
  }

  if (typeof categoryModel.findDuplicateInScope === 'function') {
    const duplicate = await categoryModel.findDuplicateInScope(
      userId,
      categoryName,
      categoryType,
      categoryId
    );
    if (duplicate) {
      throw new ApiError(409, `A ${categoryType.toLowerCase()} category named '${categoryName}' already exists.`);
    }
  }

  return categoryModel.updateOwned(categoryId, userId, {
    categoryName,
    categoryType,
    description,
  });
}

async function deleteCategory(userId, idParam) {
  const categoryId = parsePositiveInt(idParam, 'categoryId');
  const existing = await categoryModel.findAccessibleById(categoryId, userId);

  if (!existing) {
    throw new ApiError(404, 'Category not found.');
  }
  if (existing.isDefault || existing.userId !== userId) {
    throw new ApiError(403, "Default or other users' categories cannot be deleted.");
  }
  if (existing.transactionCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete '${existing.categoryName}' because it is used by ${existing.transactionCount} transaction(s).`
    );
  }

  const deleted = await categoryModel.removeOwned(categoryId, userId);
  if (!deleted) {
    throw new ApiError(404, 'Category not found.');
  }
  return { deleted: true, categoryId };
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
