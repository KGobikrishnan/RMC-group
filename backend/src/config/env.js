import dotenv from 'dotenv';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function readEnv(relativePath) {
  try {
    return dotenv.parse(readFileSync(fileURLToPath(new URL(relativePath, import.meta.url))));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

const base = readEnv('../../.env');
const environment = process.env.NODE_ENV || base.NODE_ENV;
const local = environment === 'production' ? {} : readEnv('../../.env.local');
// Explicit environment variables always take precedence over local files.
dotenv.populate(process.env, { ...base, ...local }, { override: false });
