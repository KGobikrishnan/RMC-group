export function getPagination(req, defaultLimit = 50, maxLimit = 250) {
  const rawPage = req.query.page ?? '1';
  const rawLimit = req.query.limit ?? String(defaultLimit);
  const page = Number(rawPage);
  const limit = Number(rawLimit);
  if (!Number.isInteger(page) || page < 1 || page > 1000000 || !Number.isInteger(limit) || limit < 1) {
    return { error: 'page and limit must be positive whole numbers.' };
  }
  const safeLimit = Math.min(limit, maxLimit);
  return {
    page,
    limit: safeLimit,
    offset: (page - 1) * safeLimit,
  };
}

export function paginationMeta(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}
