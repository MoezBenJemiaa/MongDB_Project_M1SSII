export interface OptionsPagination {
  page: number;
  limit: number;
}

export const construirePagination = (page: number, limit: number, total: number) => {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1
  };
};

export const skipPagination = ({ page, limit }: OptionsPagination): number =>
  Math.max(0, (page - 1) * limit);
