import { testDb } from './test-database';

async function globalSetup() {
  console.log('Starting global test setup...');
  
  try {
    await testDb.setup();
    console.log('Global test setup completed successfully');
  } catch (error) {
    console.error('Global test setup failed:', error);
    throw error;
  }
}

export default globalSetup;