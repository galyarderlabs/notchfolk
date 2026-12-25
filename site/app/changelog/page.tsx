import { readFileSync } from 'node:fs';
import path from 'node:path';

export default function ChangelogPage() {
  const changelog = readFileSync(path.join(process.cwd(), '..', 'CHANGELOG.md'), 'utf8');
  return (
    <main>
      <h1>Notchfolk changelog</h1>
      <pre>{changelog}</pre>
    </main>
  );
}
