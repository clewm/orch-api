# 🚀 OrchApi

> **One endpoint. All your AI models — no switching needed.**

---

## 📖 Overview

**OrchApi** is a local AI gateway designed for developers to simplify multi-model integration and improve stability.

Instead of switching between different AI providers and models, OrchApi provides a **unified API endpoint**. You only need to specify a `model` (virtual model), and the system will automatically handle:

* Multi-model routing
* Weighted load balancing
* Automatic failover
* Unified provider integration

Think of it as:

> 👉 **Nginx + API Gateway for AI models**

---

## ✨ Key Features

### 🔗 Unified API Entry

* Compatible with OpenAI / Claude-style APIs
* One endpoint to access all AI capabilities

---

### 🧠 Virtual Models

* Use `model` as a capability alias (e.g., `coder`, `writer`)
* Abstract away underlying providers and models

---

### ⚖️ Weighted Load Balancing

* Configure multiple AI providers in one group
* Distribute requests based on weight

---

### 🔁 Automatic Failover

* Primary models fail → automatically switch to backup models
* Improves overall reliability

---

### 🎨 Visual Configuration UI

* Grid-based model group management
* Intuitive weight distribution display
* Drag-and-adjust interactions

---

### 🔌 Multi-Provider Support

* Fully customizable:

  * Base URL
  * API Key
  * Model ID
* Works with any OpenAI-compatible API service

---

## 📦 Features (Current)

* [x] Virtual model (`model`) mapping
* [x] Model Group management
* [x] Multiple provider configuration
* [x] Primary / Backup model grouping
* [x] Weighted request distribution
* [x] Automatic failover (fallback)
* [x] Local Web UI for configuration
* [x] Unified API (OpenAI-compatible)

---

## 🧪 Usage

---

### 🖥️ Option 1: Download Windows Executable (Recommended)

1. Go to GitHub Releases
2. Download the latest `.exe`
3. Run the executable
4. Open the local Web UI (see terminal output for URL)

---

### 🛠️ Option 2: Run Locally

```bash
# Clone the repository
git clone https://github.com/your-repo/orchapi.git

# Enter directory
cd orchapi

# Install dependencies
npm install

# Start development server
npm run dev
```

---

### ⚙️ Build Windows Executable

```bash
npm run build
```

After building, a `.exe` file will be generated and can be run directly.

---

## 🔌 API Example

```json
POST /v1/chat/completions

{
  "model": "coder",
  "messages": [
    { "role": "user", "content": "Write a pagination function" }
  ]
}
```

---

### 📌 How It Works

```text
model = coder
   ↓
Mapped to Model Group
   ↓
Select provider based on weight
   ↓
If failed → switch to backup
   ↓
Return response
```

---

## 🧭 Architecture (Simplified)

```text
Client
  ↓
OrchApi (Unified Entry)
  ↓
Virtual Model
  ↓
Model Group
  ↓
Providers (Multiple AI services)
```

---

## 📌 Platform Support

* ✅ Windows (local runtime)
* 🚧 Docker (planned for server deployment)

---

## 🚀 Roadmap

* [ ] Docker deployment support
* [ ] Health checks (auto-disable unhealthy providers)
* [ ] Latency-aware routing
* [ ] Request caching & cost optimization
* [ ] Scenario-based strategy expansion
* [ ] Monitoring & analytics dashboard

---

## 💡 Positioning

> OrchApi is not just an AI tool — it's an **AI infrastructure layer**

It helps you achieve:

* More stable AI calls
* Flexible configuration
* Lower operational cost

---

## ⭐️ Support

If you find this project useful, please give it a ⭐️!

---

## 📬 Feedback

Feel free to open Issues or submit PRs 🙌
