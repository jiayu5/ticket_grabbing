/**
 * 登录态保存工具
 * 使用方法：node login.js
 * 
 * 打开浏览器，手动完成登录后按回车，自动保存 Cookie 和 localStorage
 */

const { chromium } = require('playwright');
const readline = require('readline');
const path = require('path');

const AUTH_FILE = path.join(__dirname, 'auth.json');

async function login() {
  console.log('🌐 正在打开浏览器...');
  console.log('   请在浏览器中手动登录智谱 AI，登录成功后回到此终端按回车');

  const browser = await chromium.launch({
    headless: false,
    channel: 'chrome',
    args: ['--disable-blink-features=AutomationControlled'],
  }).catch(() =>
    chromium.launch({
      headless: false,
      args: ['--disable-blink-features=AutomationControlled'],
    })
  );

  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 },
  });

  const page = await context.newPage();
  await page.goto('https://bigmodel.cn/glm-coding');

  console.log('\n📋 浏览器已打开，请完成以下步骤：');
  console.log('   1. 点击页面中的「特惠订阅」按钮');
  console.log('   2. 在弹出的登录框中完成手机号/微信登录');
  console.log('   3. 确认已登录成功（页面显示你的账号信息）');
  console.log('\n⏎  完成登录后，回到此终端窗口按回车键保存登录态...\n');

  // 等待用户按回车
  await new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question('', () => {
      rl.close();
      resolve();
    });
  });

  // 保存登录态
  await context.storageState({ path: AUTH_FILE });
  console.log(`✅ 登录态已保存到: ${AUTH_FILE}`);

  // 验证登录态
  const cookies = await context.cookies();
  const authCookies = cookies.filter(c =>
    c.domain.includes('bigmodel.cn') || c.domain.includes('zhipuai')
  );
  console.log(`   检测到 ${authCookies.length} 个相关 Cookie`);

  if (authCookies.length === 0) {
    console.warn('⚠️  警告：未检测到有效 Cookie，可能未成功登录，请重试');
  } else {
    console.log('✅ 登录态验证成功！可以运行 node scheduler.js 开始抢购');
  }

  await browser.close();
}

login().catch((err) => {
  console.error('❌ 登录失败:', err.message);
  process.exit(1);
});
