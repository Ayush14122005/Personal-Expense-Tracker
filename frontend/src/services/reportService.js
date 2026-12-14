import api from './api';

export async function fetchReportPreview(params = {}) {
  const res = await api.get('/reports/preview', { params });
  return res.data.data;
}

export async function downloadReportFile(params = {}) {
  const res = await api.get('/reports/export', {
    params,
    responseType: 'blob',
  });

  const disposition = res.headers['content-disposition'] || '';
  const match = /filename="?([^"]+)"?/i.exec(disposition);
  const ext = params.format === 'excel' ? 'xlsx' : params.format || 'csv';
  const filename = match?.[1] || `${params.reportType || 'financial'}_report.${ext}`;

  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);

  return filename;
}
