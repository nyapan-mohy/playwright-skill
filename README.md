# Playwright Skill for Claude Code

A Claude Code skill that enables sub-agents to use Playwright for browser automation **without needing to create files**. This skill is specifically designed to work around the constraint that sub-agents cannot generate files.

## Why This Skill?

### The Problem
- Sub-agents in Claude Code cannot create files
- Traditional Playwright usage requires writing test files
- MCP tools for Playwright can bloat the context window

### The Solution
This skill allows sub-agents to:
1. **Pass scripts as strings** - No file creation needed
2. **Use structured actions** - Simple JSON-based commands for common tasks
3. **Keep context clean** - Minimal context window usage compared to MCP

## Installation

```bash
npm install
npm run build
```

Install Playwright browsers:
```bash
npx playwright install
```

**Note**: In restricted environments where browser downloads may fail, you can still develop and test the skill structure. The skill will work in environments where Playwright browsers are available.

## Usage

### Method 1: Script String Execution (Most Flexible)

Sub-agents can pass Playwright scripts as strings. The script receives pre-configured `page`, `browser`, and `context` objects.

#### Example: Sub-agent usage

```typescript
// Sub-agent calls the skill with:
{
  "tool": "runPlaywrightScript",
  "input": {
    "script": "export default async (page) => { await page.goto('https://example.com'); return await page.title(); }",
    "browser": "chromium",
    "headless": true
  }
}
```

#### Full Script Example

```javascript
export default async (page, browser, context) => {
  // Navigate to a page
  await page.goto('https://github.com/microsoft/playwright');

  // Take a screenshot
  await page.screenshot({ path: 'playwright-output/github.png' });

  // Extract data
  const title = await page.title();
  const stars = await page.textContent('.octicon-star');

  // Return results
  return {
    title,
    stars,
    screenshot: 'playwright-output/github.png'
  };
}
```

### Method 2: Structured Actions (Simpler for Basic Tasks)

For common tasks, use the structured action format:

```typescript
{
  "tool": "runPlaywrightActions",
  "input": {
    "url": "https://example.com",
    "actions": [
      {
        "type": "fill",
        "selector": "#search-input",
        "value": "playwright"
      },
      {
        "type": "click",
        "selector": "#search-button"
      },
      {
        "type": "waitFor",
        "selector": ".search-results"
      },
      {
        "type": "screenshot",
        "path": "playwright-output/search-results.png"
      },
      {
        "type": "getText",
        "selector": ".result-count"
      }
    ]
  }
}
```

#### Available Actions

- **click**: Click an element
  - Required: `selector`
- **fill**: Fill an input field
  - Required: `selector`, `value`
- **screenshot**: Take a screenshot
  - Optional: `path` (default: auto-generated)
- **getText**: Extract text from an element
  - Required: `selector`
- **waitFor**: Wait for an element to appear
  - Required: `selector`
- **evaluate**: Run JavaScript in the page context
  - Required: `value` (JavaScript code as string)

## Tool Parameters

### runPlaywrightScript

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| script | string | required | Playwright script as string (must export default async function) |
| browser | string | 'chromium' | Browser type: 'chromium', 'firefox', or 'webkit' |
| headless | boolean | true | Run browser in headless mode |
| timeout | number | 30000 | Maximum execution time in milliseconds |
| outputDir | string | './playwright-output' | Directory to save screenshots and files |

### runPlaywrightActions

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| url | string | required | URL to navigate to |
| actions | array | required | Array of action objects |
| browser | string | 'chromium' | Browser type: 'chromium', 'firefox', or 'webkit' |
| headless | boolean | true | Run browser in headless mode |

## Response Format

### Success Response
```json
{
  "success": true,
  "result": "any value returned by the script",
  "message": "Script executed successfully"
}
```

### Error Response
```json
{
  "success": false,
  "error": "error message",
  "stack": "error stack trace"
}
```

## Use Cases

### Web Scraping
```javascript
export default async (page) => {
  await page.goto('https://news.ycombinator.com');

  const articles = await page.$$eval('.titleline > a', links =>
    links.map(a => ({
      title: a.textContent,
      url: a.href
    }))
  );

  return articles.slice(0, 10);
}
```

### Form Testing
```javascript
export default async (page) => {
  await page.goto('https://example.com/login');

  await page.fill('#username', 'testuser');
  await page.fill('#password', 'testpass');
  await page.click('#login-button');

  await page.waitForSelector('.dashboard');

  return {
    success: true,
    message: 'Login successful'
  };
}
```

### Screenshot Capture
```javascript
export default async (page) => {
  await page.goto('https://example.com');
  await page.setViewportSize({ width: 1920, height: 1080 });

  await page.screenshot({
    path: 'playwright-output/full-page.png',
    fullPage: true
  });

  return {
    screenshot: 'playwright-output/full-page.png'
  };
}
```

### Visual Regression Testing
```javascript
export default async (page) => {
  await page.goto('https://example.com');

  // Take screenshots at different viewports
  const screenshots = [];

  for (const viewport of [
    { width: 375, height: 667 },   // Mobile
    { width: 768, height: 1024 },  // Tablet
    { width: 1920, height: 1080 }  // Desktop
  ]) {
    await page.setViewportSize(viewport);
    const path = `playwright-output/${viewport.width}x${viewport.height}.png`;
    await page.screenshot({ path });
    screenshots.push(path);
  }

  return { screenshots };
}
```

## Integration with Claude Code

### As a Skill

Add this skill to your Claude Code skills directory and sub-agents can automatically use it:

```typescript
// Sub-agent can now call:
// - runPlaywrightScript
// - runPlaywrightActions
```

### Example Sub-agent Prompt

```
You need to scrape the top 10 articles from Hacker News.
Use the Playwright skill to navigate to the site and extract the data.
Return the results as a JSON array.
```

The sub-agent would then call:
```typescript
runPlaywrightScript({
  script: `export default async (page) => {
    await page.goto('https://news.ycombinator.com');
    const articles = await page.$$eval('.titleline > a', links =>
      links.slice(0, 10).map(a => ({
        title: a.textContent,
        url: a.href
      }))
    );
    return articles;
  }`
})
```

## Advantages Over MCP

1. **Reduced Context Window Usage**: Tools are simple and well-defined
2. **No File System Access Needed**: Works perfectly with sub-agent constraints
3. **Flexible Script Execution**: Full Playwright API available as strings
4. **Structured Actions**: Simple tasks don't need full scripts

## Development

```bash
# Watch mode for development
npm run dev

# Build
npm run build

# Test
npm test
```

## Limitations

- Scripts must be valid ES modules (use `export default`)
- Dynamic imports use data URLs (Node.js 18+ required)
- Large scripts may impact performance (keep them concise)
- Error handling is important (wrap risky operations in try-catch)

## Security Considerations

- Scripts are executed in the same process as the skill
- Validate and sanitize any user input passed to scripts
- Consider running in a sandboxed environment for untrusted scripts
- Limit execution timeout to prevent infinite loops

## License

MIT

## Contributing

Contributions welcome! Please ensure:
- Code follows TypeScript best practices
- Tests are included for new features
- Documentation is updated

## Troubleshooting

### "Module not found" errors
Make sure you've run `npm install` and `npm run build`.

### Playwright browsers not installed
Run `npx playwright install` to install browser binaries.

### Timeout errors
Increase the `timeout` parameter in your tool calls.

### Screenshots not saving
Check that the output directory exists and is writable.
