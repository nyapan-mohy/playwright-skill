/**
 * Example test file to demonstrate how to use the Playwright skill
 *
 * This is NOT meant to be run directly, but shows how a sub-agent
 * would generate script strings to pass to the skill.
 */

// Example 1: Simple page title extraction
const example1 = `export default async (page) => {
  await page.goto('https://example.com');
  const title = await page.title();
  return { title };
}`;

// Example 2: Web scraping with data extraction
const example2 = `export default async (page) => {
  await page.goto('https://github.com/trending');

  const repos = await page.$$eval('article.Box-row', articles => {
    return articles.slice(0, 5).map(article => {
      const titleEl = article.querySelector('h2 a');
      const descEl = article.querySelector('p');
      const starsEl = article.querySelector('span.d-inline-block.float-sm-right');

      return {
        name: titleEl?.textContent?.trim() || '',
        url: titleEl?.href || '',
        description: descEl?.textContent?.trim() || '',
        stars: starsEl?.textContent?.trim() || ''
      };
    });
  });

  return repos;
}`;

// Example 3: Screenshot with multiple viewports
const example3 = `export default async (page) => {
  const url = 'https://playwright.dev';
  await page.goto(url);

  const screenshots = [];
  const viewports = [
    { width: 375, height: 667, name: 'mobile' },
    { width: 768, height: 1024, name: 'tablet' },
    { width: 1920, height: 1080, name: 'desktop' }
  ];

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const path = \`playwright-output/\${viewport.name}.png\`;
    await page.screenshot({ path });
    screenshots.push(path);
  }

  return { screenshots, url };
}`;

// Example 4: Form interaction and testing
const example4 = `export default async (page) => {
  await page.goto('https://demo.playwright.dev/todomvc/');

  // Add some todos
  await page.fill('.new-todo', 'First task');
  await page.press('.new-todo', 'Enter');

  await page.fill('.new-todo', 'Second task');
  await page.press('.new-todo', 'Enter');

  await page.fill('.new-todo', 'Third task');
  await page.press('.new-todo', 'Enter');

  // Check a task
  await page.click('.todo-list li:first-child .toggle');

  // Count tasks
  const todoCount = await page.textContent('.todo-count');

  // Take screenshot
  await page.screenshot({ path: 'playwright-output/todos.png' });

  return {
    todoCount,
    screenshot: 'playwright-output/todos.png'
  };
}`;

// Example 5: Navigation and waiting
const example5 = `export default async (page) => {
  await page.goto('https://playwright.dev');

  // Click on a link
  await page.click('text=Get started');

  // Wait for navigation
  await page.waitForURL('**/docs/intro');

  // Get page content
  const heading = await page.textContent('h1');

  return {
    heading,
    currentUrl: page.url()
  };
}`;

// Example 6: Multiple pages/tabs
const example6 = `export default async (page, browser, context) => {
  // Create a new page
  const page2 = await context.newPage();

  // Navigate both pages
  await page.goto('https://example.com');
  await page2.goto('https://playwright.dev');

  // Get titles
  const title1 = await page.title();
  const title2 = await page2.title();

  // Close the second page
  await page2.close();

  return {
    page1Title: title1,
    page2Title: title2
  };
}`;

// Example 7: Error handling
const example7 = `export default async (page) => {
  try {
    await page.goto('https://example.com', { timeout: 5000 });

    const element = await page.waitForSelector('#my-element', {
      timeout: 5000
    }).catch(() => null);

    if (!element) {
      return {
        success: false,
        error: 'Element not found'
      };
    }

    const text = await element.textContent();

    return {
      success: true,
      text
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}`;

export const examples = {
  example1,
  example2,
  example3,
  example4,
  example5,
  example6,
  example7
};

/**
 * Example of how a sub-agent would call the skill:
 *
 * {
 *   "tool": "runPlaywrightScript",
 *   "input": {
 *     "script": example1,
 *     "browser": "chromium",
 *     "headless": true,
 *     "timeout": 30000
 *   }
 * }
 */
