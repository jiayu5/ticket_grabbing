/**
 * 智谱 GLM Coding Plan 抢购脚本
 * 目标：连续包季 Lite 版
 * 
 * 使用方法：
 *   1. 先运行 `node login.js` 保存登录态
 *   2. 运行 `node scheduler.js` 在指定时间自动抢购
 *   或直接运行 `node grab.js` 立即执行抢购
 */

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const CONFIG = {
  url: 'https://bigmodel.cn/glm-coding',
  authFile: path.join(__dirname, 'auth.json'),
  // 套餐类型: 'monthly'(连续包月) | 'quarterly'(连续包季) | 'yearly'(连续包年)
  planType: 'quarterly',
  // 套餐规格: 'lite' | 'pro' | 'max'
  planTier: 'lite',
  // 超时设置（毫秒）
  pageLoadTimeout: 15000,
  clickTimeout: 10000,
  // 是否无头模式（false=显示浏览器窗口，方便观察）
  headless: false,
};

/**
 * 等待倒计时
 */
function waitUntil(targetTime) {
  return new Promise((resolve) => {
    const check = () => {
      const now = Date.now();
      const diff = targetTime - now;
      if (diff <= 0) {
        resolve();
      } else if (diff > 1000) {
        const seconds = Math.ceil(diff / 1000);
        process.stdout.write(`\r⏳ 距离抢购还有 ${seconds} 秒...    `);
        setTimeout(check, Math.min(diff - 500, 500));
      } else {
        // 最后 1 秒内精确等待
        setTimeout(resolve, diff);
      }
    };
    check();
  });
}

/**
 * 主抢购逻辑
 * @param {object} options - { targetTime: Date | null }
 */
async function grab(options = {}) {
  const { targetTime = null } = options;

  // 检查登录态
  if (!fs.existsSync(CONFIG.authFile)) {
    console.error('❌ 未找到登录态文件 auth.json，请先运行 node login.js 完成登录');
    process.exit(1);
  }

  console.log('✅ 检测到登录态文件');

  // 优先使用系统已安装的 Chrome，避免重新下载 Chromium
  const browser = await chromium.launch({
    headless: CONFIG.headless,
    channel: 'chrome',   // 使用系统 Chrome；若不可用会自动回落到 Chromium
    args: ['--disable-blink-features=AutomationControlled'],
  }).catch(() =>
    // 回落到默认 Chromium
    chromium.launch({
      headless: CONFIG.headless,
      args: ['--disable-blink-features=AutomationControlled'],
    })
  );

  const context = await browser.newContext({
    storageState: CONFIG.authFile,
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 },
  });

  const page = await context.newPage();

  try {
    // ── 提前加载页面（抢购开始前 30 秒）──────────────────────────────
    console.log(`\n📦 正在预加载页面: ${CONFIG.url}`);
    await page.goto(CONFIG.url, { waitUntil: 'networkidle', timeout: CONFIG.pageLoadTimeout });
    console.log('✅ 页面加载完成');

    // ── 预先切换到「连续包季」标签 ─────────────────────────────────────
    console.log('🔄 切换到连续包季套餐...');
    await page.getByText('连续包季').first().click();
    await page.waitForTimeout(500);

    // ── 等待到指定时间 ────────────────────────────────────────────────
    if (targetTime) {
      const now = Date.now();
      const diff = targetTime.getTime() - now;
      if (diff > 0) {
        console.log(`\n🕙 将在 ${targetTime.toLocaleTimeString('zh-CN')} 开始抢购`);
        
        // 如果距目标时间 > 30s，先刷新到目标时间 -30s 再等
        if (diff > 30000) {
          await waitUntil(targetTime.getTime() - 30000);
          console.log('\n⚡ 30 秒倒计时 - 刷新页面确保最新状态...');
          await page.reload({ waitUntil: 'networkidle', timeout: CONFIG.pageLoadTimeout });
          await page.getByText('连续包季').first().click();
          await page.waitForTimeout(300);
        }
        
        await waitUntil(targetTime.getTime());
        console.log('\n🚀 时间到！立即开始抢购...');
      }
    } else {
      console.log('\n🚀 立即开始抢购...');
    }

    // ── 点击 Lite 特惠订阅按钮 ─────────────────────────────────────────
    console.log('🖱️  点击 Lite 特惠订阅...');

    // 找到 Lite 卡片内的特惠订阅按钮
    // 页面结构: Lite 标题 → 特惠订阅按钮
    const liteCard = page.locator('.plan-card, .pricing-card, [class*="card"]').filter({ hasText: 'Lite' }).first();
    let subscribeBtn;

    try {
      // 优先在 Lite 卡片内找按钮
      subscribeBtn = liteCard.getByRole('button', { name: '特惠订阅' });
      await subscribeBtn.waitFor({ state: 'visible', timeout: 3000 });
    } catch {
      // 回退：找页面上第一个特惠订阅按钮（连续包季下 Lite 是第一个）
      subscribeBtn = page.getByRole('button', { name: '特惠订阅' }).first();
    }

    await subscribeBtn.click({ timeout: CONFIG.clickTimeout });
    console.log('✅ 已点击特惠订阅按钮');

    // ── 等待支付/确认弹窗 ─────────────────────────────────────────────
    console.log('⏳ 等待支付页面/弹窗...');
    
    // 等待页面跳转或弹窗出现
    await Promise.race([
      page.waitForURL(/pay|order|checkout|confirm/, { timeout: 8000 }).then(() => 'url_changed'),
      page.waitForSelector('[class*="pay"], [class*="order"], [class*="confirm"], dialog', { timeout: 8000 }).then(() => 'dialog'),
    ]).catch(() => 'timeout');

    const currentUrl = page.url();
    console.log(`📍 当前页面: ${currentUrl}`);

    // 截图保存
    const screenshotPath = path.join(__dirname, `grab-result-${Date.now()}.png`);
    await page.screenshot({ path: screenshotPath, fullPage: false });
    console.log(`📸 截图已保存: ${screenshotPath}`);

    // ── 如果有支付二维码/确认按钮，提示用户 ──────────────────────────
    const snapshot = await page.content();
    if (snapshot.includes('支付') || snapshot.includes('扫码') || snapshot.includes('确认')) {
      console.log('\n💳 检测到支付页面，请在浏览器中完成支付！');
      console.log('   （浏览器窗口将保持打开，请手动完成支付）');
      // 保持浏览器打开 5 分钟等待用户操作
      await page.waitForTimeout(300000);
    } else {
      console.log('\n⚠️  未检测到支付页面，可能需要手动确认，请查看浏览器窗口');
      await page.waitForTimeout(30000);
    }

  } catch (err) {
    console.error('\n❌ 抢购过程中出错:', err.message);
    
    // 出错时截图
    try {
      const errScreenshot = path.join(__dirname, `grab-error-${Date.now()}.png`);
      await page.screenshot({ path: errScreenshot });
      console.log(`📸 错误截图: ${errScreenshot}`);
    } catch (_) {}
    
    throw err;
  } finally {
    await browser.close();
  }
}

// 直接运行时立即抢购
if (require.main === module) {
  grab().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { grab };
