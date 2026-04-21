/**
 * 定时抢购调度器
 * 
 * 使用方法：
 *   node scheduler.js              # 使用默认配置（明天10:00:00）
 *   node scheduler.js 10:00:00     # 今天 10:00:00
 *   node scheduler.js 2026-04-22 10:00:00   # 指定日期时间
 *   node scheduler.js now          # 立即执行
 */

const { grab } = require('./grab');

function parseTargetTime(args) {
  if (args.length === 0) {
    // 默认：今天 10:00:00（如果已过则明天）
    const now = new Date();
    const target = new Date();
    target.setHours(10, 0, 0, 0);
    if (target <= now) {
      target.setDate(target.getDate() + 1);
      console.log('⚠️  今天 10:00 已过，设为明天 10:00:00');
    }
    return target;
  }

  if (args[0] === 'now') {
    return null; // 立即执行
  }

  // 解析时间字符串
  let dateStr = '';
  let timeStr = '';

  if (args.length === 1) {
    // 只有时间，如 "10:00:00"
    timeStr = args[0];
    const today = new Date();
    dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  } else {
    // 日期 + 时间
    dateStr = args[0];
    timeStr = args[1];
  }

  const target = new Date(`${dateStr}T${timeStr}`);
  if (isNaN(target.getTime())) {
    console.error(`❌ 无效的时间格式: ${args.join(' ')}`);
    console.error('   支持格式: 10:00:00 | 2026-04-22 10:00:00 | now');
    process.exit(1);
  }

  return target;
}

async function main() {
  const args = process.argv.slice(2);
  const targetTime = parseTargetTime(args);

  console.log('╔════════════════════════════════════════════╗');
  console.log('║   智谱 GLM Coding Plan 抢购脚本            ║');
  console.log('║   目标：连续包季 Lite 版                   ║');
  console.log('╚════════════════════════════════════════════╝\n');

  if (targetTime) {
    const now = new Date();
    const diff = targetTime.getTime() - now.getTime();
    
    if (diff < 0) {
      console.error(`❌ 目标时间 ${targetTime.toLocaleString('zh-CN')} 已过去，请重新指定时间`);
      process.exit(1);
    }

    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);

    console.log(`🎯 抢购目标：${targetTime.toLocaleString('zh-CN', { 
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false 
    })}`);
    console.log(`⏰ 当前时间：${now.toLocaleString('zh-CN', { 
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false 
    })}`);
    console.log(`⌛ 还需等待：${hours}小时 ${minutes}分 ${seconds}秒\n`);
  } else {
    console.log('🚀 立即执行抢购...\n');
  }

  try {
    await grab({ targetTime });
  } catch (err) {
    console.error('\n❌ 抢购失败:', err.message);
    process.exit(1);
  }
}

main();
