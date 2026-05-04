# 🚀 OrchApi

> **不用切模型，一个入口搞定所有AI调用**

---

## 📖 项目简介

**OrchApi** 是一个面向开发者的本地 AI 网关系统，旨在解决多模型调用复杂、切换成本高、稳定性差等问题。

通过统一的 API 接口，用户无需关心底层具体使用哪个模型或服务提供商，只需传入一个 `model`（虚拟模型），系统即可自动完成：

* 多模型分流调度
* 权重负载均衡
* 故障自动切换
* 多提供商统一接入

你可以把它理解为：

> 👉 **AI 领域的 Nginx + API Gateway**

---

## ✨ 核心特性

### 🔗 统一入口调用

* 兼容 OpenAI / Claude 风格接口
* 一个 API 地址，接入所有模型能力

---

### 🧠 虚拟模型（Virtual Model）

* 使用 `model` 作为能力入口（如：`coder` / `writer`）
* 隐藏底层真实模型与调度逻辑

---

### ⚖️ 多模型权重调度

* 支持多个 AI 提供商同时配置
* 按权重分配请求（类似负载均衡）

---

### 🔁 自动故障转移

* 主力模型失败 → 自动切换备用模型
* 提升整体稳定性

---

### 🎨 可视化配置界面

* 模型组网格化管理
* 权重分布直观展示
* 支持拖拽调整比例

---

### 🔌 多 Provider 支持

* 支持自定义：

  * Base URL
  * API Key
  * Model ID
* 可接入任意兼容接口的 AI 服务

---

## 📦 功能清单（当前版本）

* [x] 虚拟模型（model）映射
* [x] 模型组（Model Group）管理
* [x] 多 Provider 配置
* [x] 主力 / 备用模型分组
* [x] 权重负载均衡调度
* [x] 故障自动切换（Fallback）
* [x] 可视化管理界面（本地 Web UI）
* [x] 统一 API 接口（兼容 OpenAI 格式）

---

## 🧪 使用方式

---

### 🖥️ 方式一：下载 Windows 可执行文件（推荐）

1. 前往 GitHub Releases 页面
2. 下载最新版本 `.exe`
3. 双击运行
4. 打开浏览器访问本地 Web 管理界面（默认地址见启动日志）

---

### 🛠️ 方式二：本地开发运行

```bash
# 克隆项目
git clone https://github.com/your-repo/orchapi.git

# 进入目录
cd orchapi

# 安装依赖
npm install

# 启动项目
npm run dev
```

---

### ⚙️ 构建 Windows 可执行文件

```bash
npm run build
```

构建完成后，将生成 `.exe` 文件，可直接运行。

---

## 🔌 API 调用示例

```json
POST /v1/chat/completions

{
  "model": "coder",
  "messages": [
    { "role": "user", "content": "写一个分页函数" }
  ]
}
```

---

### 📌 调用流程说明

```text
model = coder
   ↓
映射到模型组（Model Group）
   ↓
按权重选择主力模型
   ↓
请求失败 → 自动切换备用模型
   ↓
返回结果
```

---

## 🧭 系统架构（简化）

```text
Client
  ↓
OrchApi（统一入口）
  ↓
Virtual Model（model）
  ↓
Model Group（模型组）
  ↓
Providers（多AI服务）
```

---

## 📌 当前支持平台

* ✅ Windows（本地运行）
* 🚧 Docker（开发中，后续支持服务器部署）

---

## 🚀 未来规划

* [ ] Docker 容器部署支持
* [ ] 健康检查（自动剔除异常节点）
* [ ] 延迟感知调度（更优路径选择）
* [ ] 请求缓存与成本优化
* [ ] 多策略能力扩展（场景化模型组）
* [ ] 统计分析与调用监控

---

## 💡 项目定位

> OrchApi 不是一个 AI 工具，而是一个 **AI 调用基础设施层**

帮助你实现：

* 更稳定的调用
* 更灵活的配置
* 更低的使用成本

---

## ⭐️ 如果这个项目对你有帮助

欢迎 Star ⭐️ 支持一下！

---

## 📬 反馈与交流

如有问题或建议，欢迎提交 Issue 或 PR 🙌
