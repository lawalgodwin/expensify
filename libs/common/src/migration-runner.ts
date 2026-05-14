import AppDataSource from './database/data-source';

async function main() {
  try {
    await AppDataSource.initialize();
    const migrations = await AppDataSource.runMigrations();
    await AppDataSource.destroy();
    process.exit(0);
  } catch (err) {
    console.error('Migration runner error:', err);
    process.exit(1);
  }
}

main();
