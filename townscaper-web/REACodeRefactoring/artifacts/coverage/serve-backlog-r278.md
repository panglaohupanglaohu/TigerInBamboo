# 8769 环境 · backlog=5 会不会真的现出 `ERR_CONNECTION_RESET`（第 278 轮对照实验，结掉 r256 的"未证"）

无对应视频（环境条目，`next[7]`）。问题来自 r256：`tools/serve.py` 把 `request_queue_size` 从默认 5
提到 256，当时现场只见到 `ERR_CONNECTION_RESET` + `window.rea` 不存在，**没能证明 backlog=5 是原因**。

## 实验

同一台机器、同一目录、同一 HTTP handler（`http.server.SimpleHTTPRequestHandler` + `ThreadingTCPServer`），
**只改 `request_queue_size`**，用 node `http.get`（`agent:false`，15s 超时）一次打 40 并发。

| 服务 | backlog | 轮次 | 结果 |
| --- | --- | --- | --- |
| 8791 对照 | **5** | 11 轮 × 40 并发 | **10 轮出现 `ECONNRESET`**（3/4/1/1/1/1/0/1 条，单轮失败率 0–10%） |
| 8792 对照 | **256** | 5 轮 × 40 并发 | 5/5 全部 40×200，**0 错误** |
| 8769 真实 | 256（现有 `serve.py`） | 3 轮 × 40 并发 | 3/3 全部 40×200，**0 错误** |

## 结论

- **backlog=5 在这台 macOS 上可复现 `ECONNRESET`**（11 轮里 10 轮中招，单轮 1–4 条 / 40），
  而 256 在同一时段 8 轮（5 + 3）全 0 —— **r256 的怀疑成立**，那条"未证"结案。
- 失败是**概率性**的（并发 40 时后端 accept 队列溢出 → 内核直接 RST），所以它伪装成"测试超时 / 页面空白"
  且**重跑一遍常常就好了** —— 这就是 r238/r254/r256 三次被误导的机制。
- 现有 `serve.py` 的 256 + `tools/serve-guard.mjs` 是正确配置，**不需要改代码**。
  一条操作口径：以后见到 `ERR_CONNECTION_RESET` 或 `window.rea` 不存在，先 `lsof -iTCP:8769`
  确认是**哪个进程**在听，再看它的 backlog —— 别再怀疑断言。

## 仍未做

触发错峰（两条自动化与本任务整点同触发、共用 8769 与一把锁）未动：本次单跑未见互顶，
但两个进程同时改 `learn/data.js` 的风险仍在，靠 `coverage-lock.mjs` 挡。

## 验证

```
python3 /tmp/backlog-test.py 8791 5     # 对照（已 kill）
python3 /tmp/backlog-test.py 8792 256   # 对照（已 kill）
node /tmp/conc.cjs <port> 40            # 40 并发，输出 {codes, errs, ms}
```
