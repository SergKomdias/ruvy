export function toggleReaction(reactions, person, icon) {
  const current = [reactions[person] ?? []].flat();
  const next = current.includes(icon)
    ? current.filter((v) => v !== icon)
    : [...current, icon];
  if (next.length > 3) return false;
  if (!next.length) delete reactions[person];
  else reactions[person] = next.length === 1 ? next[0] : next;
  return true;
}
