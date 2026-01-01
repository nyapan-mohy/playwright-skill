import Anthropic from '@anthropic-ai/sdk';
import { chromium, firefox, webkit, Browser, Page } from 'playwright';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

/**
 * Playwright Skill for Claude Code
 *
 * This skill enables sub-agents to use Playwright for browser automation
 * without needing to generate files. Sub-agents can pass scripts as strings.
 */

interface PlaywrightScriptParams {
  script: string;
  browser?: 'chromium' | 'firefox' | 'webkit';
  headless?: boolean;
  timeout?: number;
  outputDir?: string;
}

interface PlaywrightActionParams {
  url: string;
  actions: Array<{
    type: 'click' | 'fill' | 'screenshot' | 'getText' | 'waitFor' | 'evaluate';
    selector?: string;
    value?: string;
    path?: string;
    script?: string;
    timeout?: number;
  }>;
  browser?: 'chromium' | 'firefox' | 'webkit';
  headless?: boolean;
}

const tools: Anthropic.Tool[] = [
  {
    name: 'runPlaywrightScript',
    description: 'Execute a Playwright script provided as a string. The script receives a pre-configured browser page object. Perfect for sub-agents that cannot create files. The script should export a default async function that takes (page, browser, context) as parameters.',
    input_schema: {
      type: 'object',
      properties: {
        script: {
          type: 'string',
          description: 'Playwright script as a string. Should export default async function(page, browser, context) { ... }. Example: "export default async (page) => { await page.goto(\'https://example.com\'); return await page.title(); }"'
        },
        browser: {
          type: 'string',
          enum: ['chromium', 'firefox', 'webkit'],
          description: 'Browser type to use',
          default: 'chromium'
        },
        headless: {
          type: 'boolean',
          description: 'Run browser in headless mode',
          default: true
        },
        timeout: {
          type: 'number',
          description: 'Maximum execution time in milliseconds',
          default: 30000
        },
        outputDir: {
          type: 'string',
          description: 'Directory to save screenshots and files',
          default: './playwright-output'
        }
      },
      required: ['script']
    }
  },
  {
    name: 'runPlaywrightActions',
    description: 'Execute a sequence of Playwright actions defined as structured data. Easier to use than runPlaywrightScript for simple automation tasks.',
    input_schema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'URL to navigate to'
        },
        actions: {
          type: 'array',
          description: 'Array of actions to perform',
          items: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                enum: ['click', 'fill', 'screenshot', 'getText', 'waitFor', 'evaluate'],
                description: 'Type of action to perform'
              },
              selector: {
                type: 'string',
                description: 'CSS selector (for click, fill, getText, waitFor)'
              },
              value: {
                type: 'string',
                description: 'Value to input (for fill) or JavaScript to evaluate (for evaluate)'
              },
              path: {
                type: 'string',
                description: 'File path to save screenshot (for screenshot action)'
              },
              timeout: {
                type: 'number',
                description: 'Timeout for this specific action in milliseconds',
                default: 5000
              }
            },
            required: ['type']
          }
        },
        browser: {
          type: 'string',
          enum: ['chromium', 'firefox', 'webkit'],
          description: 'Browser type to use',
          default: 'chromium'
        },
        headless: {
          type: 'boolean',
          description: 'Run browser in headless mode',
          default: true
        }
      },
      required: ['url', 'actions']
    }
  }
];

async function getBrowser(browserType: 'chromium' | 'firefox' | 'webkit' = 'chromium', headless: boolean = true): Promise<Browser> {
  switch (browserType) {
    case 'firefox':
      return await firefox.launch({ headless });
    case 'webkit':
      return await webkit.launch({ headless });
    case 'chromium':
    default:
      return await chromium.launch({ headless });
  }
}

async function runPlaywrightScript(params: PlaywrightScriptParams): Promise<any> {
  const { script, browser: browserType = 'chromium', headless = true, timeout = 30000, outputDir = './playwright-output' } = params;

  let browser: Browser | null = null;

  try {
    // Ensure output directory exists
    try {
      mkdirSync(outputDir, { recursive: true });
    } catch (e) {
      // Directory might already exist
    }

    browser = await getBrowser(browserType, headless);
    const context = await browser.newContext();
    const page = await context.newPage();

    // Set default timeout
    page.setDefaultTimeout(timeout);

    // Execute the script using dynamic import with data URL
    // We create a module from the script string
    const moduleCode = script.includes('export default') ? script : `export default ${script}`;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(moduleCode).toString('base64')}`;

    try {
      // Import the module and execute
      const module = await import(dataUrl);
      const fn = module.default;

      if (typeof fn !== 'function') {
        throw new Error('Script must export a default function');
      }

      const result = await fn(page, browser, context);

      return {
        success: true,
        result,
        message: 'Script executed successfully'
      };
    } catch (scriptError: any) {
      return {
        success: false,
        error: scriptError.message,
        stack: scriptError.stack
      };
    }
  } catch (error: any) {
    return {
      success: false,
      error: error.message,
      stack: error.stack
    };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

async function runPlaywrightActions(params: PlaywrightActionParams): Promise<any> {
  const { url, actions, browser: browserType = 'chromium', headless = true } = params;

  let browser: Browser | null = null;
  const results: any[] = [];

  try {
    browser = await getBrowser(browserType, headless);
    const context = await browser.newContext();
    const page = await context.newPage();

    // Navigate to URL
    await page.goto(url);
    results.push({ action: 'goto', url, success: true });

    // Execute actions
    for (const action of actions) {
      try {
        const timeout = action.timeout || 5000;

        switch (action.type) {
          case 'click':
            if (!action.selector) throw new Error('selector required for click action');
            await page.click(action.selector, { timeout });
            results.push({ action: 'click', selector: action.selector, success: true });
            break;

          case 'fill':
            if (!action.selector || !action.value) throw new Error('selector and value required for fill action');
            await page.fill(action.selector, action.value, { timeout });
            results.push({ action: 'fill', selector: action.selector, success: true });
            break;

          case 'screenshot':
            const screenshotPath = action.path || `./screenshot-${Date.now()}.png`;
            await page.screenshot({ path: screenshotPath, timeout });
            results.push({ action: 'screenshot', path: screenshotPath, success: true });
            break;

          case 'getText':
            if (!action.selector) throw new Error('selector required for getText action');
            const text = await page.textContent(action.selector, { timeout });
            results.push({ action: 'getText', selector: action.selector, text, success: true });
            break;

          case 'waitFor':
            if (!action.selector) throw new Error('selector required for waitFor action');
            await page.waitForSelector(action.selector, { timeout });
            results.push({ action: 'waitFor', selector: action.selector, success: true });
            break;

          case 'evaluate':
            if (!action.value) throw new Error('value (JavaScript code) required for evaluate action');
            const evalResult = await page.evaluate(action.value);
            results.push({ action: 'evaluate', result: evalResult, success: true });
            break;

          default:
            results.push({ action: action.type, success: false, error: 'Unknown action type' });
        }
      } catch (actionError: any) {
        results.push({
          action: action.type,
          success: false,
          error: actionError.message
        });
      }
    }

    return {
      success: true,
      results
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message,
      stack: error.stack,
      results
    };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

async function processToolCall(toolName: string, toolInput: any): Promise<any> {
  switch (toolName) {
    case 'runPlaywrightScript':
      return await runPlaywrightScript(toolInput);
    case 'runPlaywrightActions':
      return await runPlaywrightActions(toolInput);
    default:
      return { error: `Unknown tool: ${toolName}` };
  }
}

export { tools, processToolCall, runPlaywrightScript, runPlaywrightActions };
export default { tools, processToolCall };
