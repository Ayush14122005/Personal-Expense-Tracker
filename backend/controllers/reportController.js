const asyncHandler = require('../utils/asyncHandler');
const reportService = require('../services/reportService');

const getReportPreview = asyncHandler(async (req, res) => {
  const data = await reportService.getReportDataset(req.user.userId, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

const downloadReport = asyncHandler(async (req, res) => {
  const file = await reportService.exportReport(req.user.userId, req.query);
  res.setHeader('Content-Type', file.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
  res.status(200).send(file.buffer);
});

module.exports = {
  getReportPreview,
  downloadReport,
};
