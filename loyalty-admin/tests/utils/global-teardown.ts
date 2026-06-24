import { testDb } from './test-database';

async function globalTeardown() {
  console.log('Starting global test teardown...');
  
  try {
    await testDb.cleanup();
    await testDb.disconnect();
    console.log('Global test teardown completed successfully');
  } catch (error) {
    console.error('Global test teardown failed:', error);
    throw error;
  }
}

export default globalTeardown;