export function normalizeSearch(value: string) {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeCompactSearch(value: string) {
  return compactSearchText(normalizeSearch(value));
}

export function compactSearchText(normalized: string) {
  return normalized.replace(/[\s_.-]+/g, '');
}

export function prepareSearchText(value: string) {
  const normalized = normalizeSearch(value);
  return { normalized, compact: compactSearchText(normalized) };
}

export function matchesSearchText(
  candidate: ReturnType<typeof prepareSearchText>,
  filter: ReturnType<typeof prepareSearchText>,
) {
  return (
    candidate.normalized.includes(filter.normalized) ||
    (!!filter.compact && candidate.compact.includes(filter.compact))
  );
}

export function prepareQualifiedSearch(value: string, exact: boolean) {
  const query = value.trim();
  const separator = query.indexOf('.');
  const schema = separator < 0 ? null : query.slice(0, separator);
  const name = query.slice(separator + 1);
  const filter = prepareSearchText(name);
  const normalizedSchema = schema === null ? null : normalizeSearch(schema);

  return (
    candidate: string,
    candidateSchema?: string,
    prepared = prepareSearchText(candidate),
    preparedSchema = normalizeSearch(candidateSchema ?? ''),
  ) => {
    if (exact)
      return schema === null
        ? candidate === name
        : `${candidateSchema}.${candidate}`.trim() === query;
    if (normalizedSchema !== null && (!candidateSchema || preparedSchema !== normalizedSchema))
      return false;
    return matchesSearchText(prepared, filter);
  };
}
