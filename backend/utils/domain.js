function normalizeDomain(value = "") {
  return value
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split("/")[0]
    .trim()
    .toLowerCase();
}

function normalizeList(list = []) {
  return [...new Set(list.map(normalizeDomain).filter(Boolean))].sort();
}

module.exports = { normalizeDomain, normalizeList };
