import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

/** Prefer the staging environment file in use today and support the previous filename. */
export async function readStagingEnv(root: string) {
  for (const filename of ['.env.local', '.env.supabase-dev.local']) {
    let contents: string;
    try { contents = await readFile(resolve(root, filename), 'utf8'); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw new Error(`Could not read ${filename}.`, { cause: error });
    }
    try { return parseEnv(contents); }
    catch { throw new Error(`Could not parse ${filename}.`); }
  }
  throw new Error('Create an ignored .env.local using the staging settings in .env.example.');
}
