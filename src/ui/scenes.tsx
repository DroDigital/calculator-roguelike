export function Scene({ id }: { id: string; page: string; data: Record<string, number> }) {
  return <svg class="scene" viewBox="0 0 320 150" aria-hidden="true"><rect width="320" height="150" fill="#fbe3b5" /><text x="160" y="80" text-anchor="middle">{id}</text></svg>;
}
