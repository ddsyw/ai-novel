const chineseFallback: Record<string, string> = {
  逆: 'ni',
  天: 'tian',
  改: 'gai',
  命: 'ming'
};

export function makeId(prefix: string, seed: string = crypto.randomUUID()): string {
  return `${prefix}_${seed.replace(/[^a-zA-Z0-9]/g, '').slice(0, 24)}`;
}

export function slugifyTitle(title: string, fallback = 'untitled'): string {
  const expanded = Array.from(title)
    .map((char) => (chineseFallback[char] ? ` ${chineseFallback[char]} ` : char))
    .join('');

  const slug = expanded
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return slug || fallback;
}
