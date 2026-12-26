import { connectDatabase } from './index.js';
import { seedIfEmpty } from './seed.js';

await connectDatabase();
const force = process.argv.includes('--force');
const result = await seedIfEmpty({ force });
console.log('[Seed CLI]', result);
process.exit(0);
