export function sendInternalError(res, operation, err, message = 'An unexpected server error occurred.') {
  console.error(`${operation}:`, err);
  if (res.headersSent) return;
  return res.status(500).json({ success: false, error: message });
}
