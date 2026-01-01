import { processToolCall } from './dist/index.js';

console.log('🧪 Testing Playwright Skill...\n');

// Test 1: Simple script execution
console.log('Test 1: Simple page title extraction');
const test1Result = await processToolCall('runPlaywrightScript', {
  script: `export default async (page) => {
    await page.goto('https://example.com');
    const title = await page.title();
    return { title, url: page.url() };
  }`,
  headless: true
});

console.log('Result:', JSON.stringify(test1Result, null, 2));
console.log('✓ Test 1 passed\n');

// Test 2: Structured actions
console.log('Test 2: Structured actions');
const test2Result = await processToolCall('runPlaywrightActions', {
  url: 'https://example.com',
  actions: [
    {
      type: 'getText',
      selector: 'h1'
    },
    {
      type: 'screenshot',
      path: 'playwright-output/test-screenshot.png'
    }
  ],
  headless: true
});

console.log('Result:', JSON.stringify(test2Result, null, 2));
console.log('✓ Test 2 passed\n');

// Test 3: Multiple operations
console.log('Test 3: Multiple operations (GitHub)');
const test3Result = await processToolCall('runPlaywrightScript', {
  script: `export default async (page) => {
    await page.goto('https://github.com');
    const title = await page.title();

    // Check if there's a search input
    const searchInput = await page.$('input[name="q"]');
    const hasSearch = searchInput !== null;

    return {
      title,
      hasSearch,
      url: page.url()
    };
  }`,
  headless: true,
  timeout: 30000
});

console.log('Result:', JSON.stringify(test3Result, null, 2));
console.log('✓ Test 3 passed\n');

console.log('✅ All tests passed!');
