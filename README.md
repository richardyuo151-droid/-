# Douyin Hot Monitor

一个本地运行的抖音热点评论机会监控台。它聚合公开热榜，按“骗局、信息差、商业模式、流量机制、认知、命运、职场、社会争议”等维度给热点打分，并生成适合人工二次编辑的评论草稿。

> 设计边界：本项目不登录抖音、不自动发布评论、不批量操作账号。它只做热点发现、评论草稿和人工进度记录。

## Features

- 聚合抖音相关实时热榜，并在 API 源失效时解析可访问的 HTML 榜单。
- 用目标关键词和风险词给热点打机会分。
- 自动隐藏灾难事故类高风险话题，减少不合适的评论场景。
- 根据热点类型生成可复制的评论草稿。
- 一键打开抖音搜索页面，由用户手动判断和发布。
- 记录“1000赞进度”：评论状态、点赞数、话题链接和草稿。
- 支持手动导入热榜词：从抖音热点宝、巨量算数或其他榜单复制一行一个话题即可。

## Quick Start

```powershell
cd F:\Users\86153\projects\douyin-hot-monitor
npm start
```

然后打开：

```text
http://localhost:7860
```

可选端口：

```powershell
$env:PORT=8899
npm start
```

## Scripts

```powershell
npm start
npm run check
```

## Data Sources

当前内置数据源：

- `https://api-hot.imsyy.top/douyin_new/new`
- `https://api-hot.imsyy.top/douyin/new`
- `https://api-hot.imsyy.top/weibo/new`
- `https://api-hot.imsyy.top/baidu/new`
- `https://api-hot.imsyy.top/toutiao/new`
- `https://hot.nxux.cn/hot?type=douyin`
- `https://www.xpaihang.com/platform/douyin`

公开聚合源可能失效、限流、延迟或被网络环境拦截。面板会显示每个源的成功/失败状态。

## How It Works

1. 后端 `server.js` 拉取或解析公开热榜。
2. 后端将不同来源的话题归一化、去重、打分。
3. 前端 `public/app.js` 按关键词、最低分、类型、风险过滤展示机会。
4. 用户复制评论草稿，在抖音里人工修改和发布。
5. 用户把有潜力的评论加入跟踪，记录点赞变化。

## Scoring

机会分由这些因素组成：

- 热榜排名
- 热度值
- 数据源权重
- 目标关键词命中
- 话题分类命中
- 高风险词惩罚

没有命中目标关键词或分类的话题会降权，避免纯娱乐、纯体育热点占据前排。

## Responsible Use

这个工具适合做内容运营研究和人工评论辅助，不适合做垃圾评论、批量引流或自动化账号操作。

建议：

- 评论前先看完整视频和评论区语境。
- 评论本身要提供观点，而不是只做账号推荐。
- 不在灾难、伤亡、重大事故等话题下夹带推广。
- 不复制粘贴同一句话刷屏。
- 尊重平台规则和创作者社区。

## Project Structure

```text
.
├── public/
│   ├── app.js
│   ├── index.html
│   └── style.css
├── server.js
├── package.json
├── README.md
└── docs/
```

## License

MIT
