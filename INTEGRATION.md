# Claude Code Integration Guide

This guide explains how to integrate the Playwright skill into Claude Code for use by sub-agents.

## Integration Methods

### Method 1: As a Claude Code Skill (Recommended)

Claude Code skills are TypeScript/JavaScript modules that export tools following the Anthropic SDK format.

#### Project Structure
```
your-claude-project/
├── .claude/
│   └── skills/
│       └── playwright/
│           ├── package.json
│           ├── dist/
│           │   └── index.js
│           └── ...
```

#### Installation

1. **Copy this skill to your Claude Code skills directory:**
   ```bash
   cp -r playwright-skill ~/.claude/skills/playwright
   # or your project-specific skills directory
   ```

2. **Build the skill:**
   ```bash
   cd ~/.claude/skills/playwright
   npm install
   npm run build
   ```

3. **Install Playwright browsers:**
   ```bash
   npx playwright install chromium
   ```

#### Usage in Claude Code

Once installed, sub-agents can automatically use the Playwright tools:

```typescript
// Sub-agent automatically has access to:
// - runPlaywrightScript
// - runPlaywrightActions

// Example sub-agent call:
{
  tool_name: "runPlaywrightScript",
  tool_input: {
    script: `export default async (page) => {
      await page.goto('https://example.com');
      return await page.title();
    }`
  }
}
```

### Method 2: Direct Import in Your Code

You can also import and use the skill directly in your own TypeScript/JavaScript code:

```typescript
import { processToolCall, runPlaywrightScript } from 'playwright-skill';

// Method 1: Using processToolCall (matches Claude Code interface)
const result = await processToolCall('runPlaywrightScript', {
  script: `export default async (page) => {
    await page.goto('https://example.com');
    return await page.title();
  }`
});

console.log(result);

// Method 2: Direct function call
const result2 = await runPlaywrightScript({
  script: `export default async (page) => {
    await page.goto('https://github.com');
    const title = await page.title();
    return { title };
  }`,
  browser: 'chromium',
  headless: true
});

console.log(result2);
```

## Sub-Agent Usage Examples

### Example 1: Simple Web Scraping Task

**User Request:**
> "Get the title and first heading from example.com"

**Sub-agent would call:**
```typescript
{
  tool_name: "runPlaywrightScript",
  tool_input: {
    script: `export default async (page) => {
      await page.goto('https://example.com');
      const title = await page.title();
      const h1 = await page.textContent('h1');
      return { title, h1 };
    }`,
    headless: true
  }
}
```

### Example 2: Screenshot Capture

**User Request:**
> "Take a screenshot of the Playwright homepage"

**Sub-agent would call:**
```typescript
{
  tool_name: "runPlaywrightActions",
  tool_input: {
    url: "https://playwright.dev",
    actions: [
      {
        type: "screenshot",
        path: "playwright-output/playwright-homepage.png"
      }
    ],
    headless: true
  }
}
```

### Example 3: Form Interaction

**User Request:**
> "Test the search functionality on example.com"

**Sub-agent would call:**
```typescript
{
  tool_name: "runPlaywrightActions",
  tool_input: {
    url: "https://example.com",
    actions: [
      {
        type: "fill",
        selector: "#search",
        value: "playwright"
      },
      {
        type: "click",
        selector: "#search-button"
      },
      {
        type: "waitFor",
        selector: ".results"
      },
      {
        type: "getText",
        selector: ".result-count"
      }
    ],
    headless: true
  }
}
```

### Example 4: Data Extraction

**User Request:**
> "Get the top 5 trending repositories from GitHub"

**Sub-agent would call:**
```typescript
{
  tool_name: "runPlaywrightScript",
  tool_input: {
    script: `export default async (page) => {
      await page.goto('https://github.com/trending');

      const repos = await page.$$eval('article h2 a', links =>
        links.slice(0, 5).map(a => ({
          name: a.textContent.trim(),
          url: a.href
        }))
      );

      return repos;
    }`,
    timeout: 30000
  }
}
```

## Configuration

### Skill Configuration File

You can create a configuration file for the skill:

```json
// .claude/skills/playwright/config.json
{
  "defaultBrowser": "chromium",
  "defaultHeadless": true,
  "defaultTimeout": 30000,
  "outputDir": "./playwright-output",
  "browsers": {
    "chromium": {
      "enabled": true
    },
    "firefox": {
      "enabled": false
    },
    "webkit": {
      "enabled": false
    }
  }
}
```

### Environment Variables

```bash
# Set default browser
export PLAYWRIGHT_BROWSER=chromium

# Set default headless mode
export PLAYWRIGHT_HEADLESS=true

# Set output directory
export PLAYWRIGHT_OUTPUT_DIR=./playwright-output
```

## Best Practices for Sub-Agents

### 1. Error Handling

Always include error handling in scripts:

```typescript
export default async (page) => {
  try {
    await page.goto('https://example.com', { timeout: 10000 });

    const element = await page.waitForSelector('#my-element', {
      timeout: 5000
    }).catch(() => null);

    if (!element) {
      return { success: false, error: 'Element not found' };
    }

    return { success: true, data: await element.textContent() };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
```

### 2. Use Timeouts

Always set appropriate timeouts:

```typescript
{
  tool_name: "runPlaywrightScript",
  tool_input: {
    script: "...",
    timeout: 60000  // 60 seconds for slow sites
  }
}
```

### 3. Clean Up Resources

The skill handles browser cleanup automatically, but be mindful of:
- Closing extra pages/tabs you create
- Not creating too many concurrent contexts

### 4. Return Useful Data

Structure your return values clearly:

```typescript
export default async (page) => {
  // Good: Structured data
  return {
    success: true,
    data: {
      title: "...",
      items: [...]
    },
    metadata: {
      url: page.url(),
      timestamp: Date.now()
    }
  };

  // Avoid: Unclear or unstructured data
  return "some text";
}
```

### 5. Use Structured Actions for Simple Tasks

For simple tasks, prefer `runPlaywrightActions` over `runPlaywrightScript`:

```typescript
// Simple task: Use runPlaywrightActions
{
  tool_name: "runPlaywrightActions",
  tool_input: {
    url: "https://example.com",
    actions: [
      { type: "getText", selector: "h1" }
    ]
  }
}

// Complex task: Use runPlaywrightScript
{
  tool_name: "runPlaywrightScript",
  tool_input: {
    script: `export default async (page) => {
      // Complex logic here...
    }`
  }
}
```

## Troubleshooting

### Common Issues

1. **"Module not found" errors**
   - Ensure `npm install` and `npm run build` have been run
   - Check that the skill is in the correct directory

2. **"Browser not installed" errors**
   - Run `npx playwright install chromium`
   - Check browser binaries are in the correct location

3. **Timeout errors**
   - Increase timeout in tool call parameters
   - Check internet connectivity
   - Verify target website is accessible

4. **Script execution errors**
   - Ensure script exports a default async function
   - Check for syntax errors in the script string
   - Verify selectors are correct

## Advanced Usage

### Custom Browser Configuration

```typescript
// In your extended version of the skill
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox']
});
```

### Parallel Execution

```typescript
export default async (page, browser, context) => {
  // Create multiple pages for parallel operations
  const page2 = await context.newPage();
  const page3 = await context.newPage();

  const [result1, result2, result3] = await Promise.all([
    page.goto('https://example.com/page1').then(() => page.title()),
    page2.goto('https://example.com/page2').then(() => page2.title()),
    page3.goto('https://example.com/page3').then(() => page3.title())
  ]);

  await page2.close();
  await page3.close();

  return { result1, result2, result3 };
}
```

### Taking Multiple Screenshots

```typescript
export default async (page) => {
  await page.goto('https://example.com');

  const screenshots = [];

  // Desktop
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.screenshot({ path: 'playwright-output/desktop.png' });
  screenshots.push('desktop.png');

  // Tablet
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.screenshot({ path: 'playwright-output/tablet.png' });
  screenshots.push('tablet.png');

  // Mobile
  await page.setViewportSize({ width: 375, height: 667 });
  await page.screenshot({ path: 'playwright-output/mobile.png' });
  screenshots.push('mobile.png');

  return { screenshots };
}
```

## License

MIT
