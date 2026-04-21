# 智谱 GLM Coding Plan 抢购脚本

**目标**：自动抢购「连续包季 Lite」版，支持定时精准触发。

---

## 快速开始

### 第一步：安装依赖

```bash
cd /Users/jiayuli/Documents/ticket_grabbing
npm init -y
npm install playwright
npx playwright install chromium
```

### 第二步：保存登录态（只需做一次）

```bash
node login.js
```

浏览器会自动打开 bigmodel.cn，在页面上点击"特惠订阅"，完成手机号或微信登录后，回到终端按回车键保存 Cookie。

### 第三步：启动定时抢购

```bash
# 默认：今天（或明天）10:00:00 自动抢购
node scheduler.js

# 指定今天具体时间
node scheduler.js 10:00:00

# 指定日期 + 时间
node scheduler.js 2026-04-22 10:00:00

# 立即执行（调试用）
node scheduler.js now
```

---

## 工作原理

```
scheduler.js
    ↓ 解析目标时间
    ↓ 调用 grab.js
grab.js
    ├── 加载登录态 (auth.json)
    ├── 提前 30 秒打开页面、切换「连续包季」tab
    ├── 精确等待到目标时间
    ├── 点击 Lite「特惠订阅」按钮
    ├── 等待支付页面弹出
    └── 截图保存结果
```

---

## 文件说明

| 文件 | 作用 |
|------|------|
| `login.js` | 保存登录态到 auth.json |
| `grab.js` | 核心抢购逻辑 |
| `scheduler.js` | 定时调度器，支持命令行传参 |
| `auth.json` | 登录态存储（自动生成，勿上传 Git） |

---

## 注意事项

1. **登录态有效期**：Cookie 一般有效 7-30 天，如果抢购失败提示未登录，重新运行 `node login.js`
2. **时间精度**：脚本在目标时间前 30 秒刷新页面，然后精确等待到毫秒级触发
3. **支付步骤需手动完成**：点击抢购后，支付二维码/支付宝/微信支付需要在浏览器窗口中手动完成
4. **别关闭终端**：脚本运行期间请保持终端和浏览器开启
5. **headless 模式**：默认显示浏览器（`headless: false`），方便观察。若需后台运行可修改 `grab.js` 中的 `headless: true`

---

## 常见问题

**Q：点击后弹出登录框而不是支付框？**  
A：登录态已过期，重新运行 `node login.js`

**Q：显示"售罄"或无法点击按钮？**  
A：当前没有库存，脚本会截图记录，可以调整时间重试

**Q：如何后台运行（不占用终端）？**  
```bash
nohup node scheduler.js 10:00:00 > grab.log 2>&1 &
tail -f grab.log  # 查看日志
```
