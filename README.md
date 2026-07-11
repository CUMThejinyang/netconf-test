# NETCONF Tester

> Cherry Studio 风格的 NETCONF 设备接口调试桌面应用。
> 连接 notconf / Netopeer2 / 任何 NETCONF 设备,发送 RPC、查看响应、管理模板,一站式调试。

![Tech Stack](https://img.shields.io/badge/Electron-33-47848F?logo=electron)
![Tech Stack](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![Tech Stack](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)
![Tech Stack](https://img.shields.io/badge/Monaco_Editor-VSCode_同款-007ACC?logo=visualstudiocode)
![Tech Stack](https://img.shields.io/badge/styled--components-6.1-DB7093?logo=styled-components)
![Tech Stack](https://img.shields.io/badge/notconf-NETCONF_模拟器-00b96b)

---

## 目录

- [功能一览](#功能一览)
- [系统架构](#系统架构)
- [部署到新电脑](#部署到新电脑)
  - [1. 环境准备](#1-环境准备)
  - [2. 配置 WSL 保活(重要)](#2-配置-wsl-保活重要)
  - [3. 启动 notconf 容器(含 ietf-system 扩展)](#3-启动-notconf-容器含-ietf-system-扩展)
  - [4. 启动密码同步插件](#4-启动密码同步插件)
  - [5. 安装并启动 NETCONF Tester](#5-安装并启动-netconf-tester)
  - [6. 验证](#6-验证)
- [使用指南](#使用指南)
  - [连接设备](#连接设备)
  - [发送 RPC](#发送-rpc)
  - [管理模板](#管理模板)
  - [修改 NETCONF 登录密码](#修改-netconf-登录密码)
- [目录结构](#目录结构)
- [常见问题](#常见问题)

---

## 功能一览

| 功能 | 说明 |
|------|------|
| 🔌 **连接管理** | SSH 连接 NETCONF 服务器,支持保存账号/快速连接 |
| ⚡ **RPC 调试** | 预设模板 + 自定义 XML,请求/响应同屏展示 |
| 📋 **能力清单** | 查看服务器宣告的所有 capabilities |
| 📝 **Monaco 编辑器** | VSCode 同款 XML 高亮、行号、格式化/原始切换 |
| 💾 **RPC 历史持久化** | 每次 RPC 记录自动存盘,重启不丢(最多 1000 条) |
| ⭐ **自定义模板** | 保存常用 RPC 模板,支持搜索/重命名/删除 |
| 🌙 **暗色/亮色主题** | Cherry Studio 风格,一键切换 |
| 🔄 **密码同步插件** | 发 ietf-system 改密码报文,自动同步到 SSH 认证 |

---

## 系统架构

```
┌─────────────────────────────────────────────────────────────────┐
│              本机(Windows)                                       │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │ NETCONF Tester (Electron)                                │    │
│  │ React + styled-components + Ant Design + Monaco Editor   │    │
│  │   ↓ IPC (contextBridge)                                  │    │
│  │   Node.js 主进程 (ssh2 → subsys → NETCONF)               │    │
│  └──────────────────────┬───────────────────────────────────┘    │
│                         │ TCP :830                               │
│  ┌──────────────────────┴───────────────────────────────────┐    │
│  │ WSL2 (Ubuntu 22.04)                                      │    │
│  │  ┌──────────────────────────────────────────────────┐    │    │
│  │  │ notconf 容器 (ghcr.io/notconf/notconf:latest)   │    │    │
│  │  │  ├── Netopeer2  (NETCONF server :830)            │    │    │
│  │  │  ├── rousette   (RESTCONF server :8080)          │    │    │
│  │  │  ├── sysrepo    (YANG 数据存储)                  │    │    │
│  │  │  ├── ietf-system.yang  (扩展模块)                │    │    │
│  │  │  └── pw-sync.py (密码同步插件)                   │    │    │
│  │  └──────────────────────────────────────────────────┘    │    │
│  └──────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘

密码同步流程:
  Java/应用 发 ietf-system edit-config
    → sysrepo 检测到变更
    → pw-sync.py 插件触发
    → 同步到 ietf-netconf-server
    → SSH 登录密码随之变化 ✓
```

---

## 部署到新电脑

### 1. 环境准备

新电脑需要:

| 软件 | 版本要求 | 用途 |
|------|---------|------|
| Windows 10/11 | 22H2+ (推荐) | 宿主系统 |
| WSL2 | 最新 | 运行 Docker 容器 |
| Docker | 最新 | 运行 notconf 容器 |
| Node.js | 18+ | 运行 Electron 应用 |
| npm | 9+ | 安装依赖 |
| Git | (可选) | 克隆仓库 |

#### 安装 WSL2

以**管理员身份**打开 PowerShell,执行:

```powershell
wsl --install -d Ubuntu-22.04
```

重启电脑后,设置 WSL2 默认版本:

```powershell
wsl --set-default-version 2
```

#### 安装 Docker

打开 WSL 终端(Ubuntu),执行:

```bash
# 用阿里云镜像(国内)
curl -fsSL https://mirrors.aliyun.com/docker-ce/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://mirrors.aliyun.com/docker-ce/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
newgrp docker <<EOF
docker version
EOF
```

看到 Client + Server 都有版本号说明装好了。

#### 安装 Node.js

从 [nodejs.org](https://nodejs.org/) 下载 LTS 版本安装。

---

### 2. 配置 WSL 保活(重要)

WSL2 默认会在空闲后自动关闭,导致容器被杀。需要配置禁止休眠:

在 **Windows PowerShell** 里执行:

```powershell
# 创建 .wslconfig 文件
notepad "$env:USERPROFILE\.wslconfig"
```

写入:

```ini
[wsl2]
vmIdleTimeout=999999999
```

保存后重启 WSL:

```powershell
wsl --shutdown
```

**额外**:创建一个 Windows 计划任务,确保 WSL 常驻:

```powershell
$action = New-ScheduledTaskAction -Execute 'wsl.exe' -Argument '-u root -e bash -c "sleep infinity"'
$trigger = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -Hidden -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName 'WSL-KeepAlive' -Action $action -Trigger $trigger -Settings $settings -Force
Start-ScheduledTask -TaskName 'WSL-KeepAlive'
```

---

### 3. 启动 notconf 容器(含 ietf-system 扩展)

把 `notconf-yang/` 目录下的 YANG 文件挂载到容器。

在 WSL 中执行:

```bash
# 删除旧容器(如果有)
docker rm -f notconf 2>/dev/null

# 运行新容器(挂载 YANG 模块)
docker run -d --name notconf --restart unless-stopped \
  -p 830:830 -p 8080:80 \
  -v /mnt/c/Users/你的用户名/Desktop/netconf-test/notconf-yang:/yang-modules \
  ghcr.io/notconf/notconf:latest
```

> 把 `你的用户名` 替换成实际 Windows 用户名。

等 10 秒后验证:

```bash
docker ps --filter name=notconf --format "{{.Status}}"
```

显示 `(healthy)` 且 `ss -tlnp | grep 830` 有结果即为成功。

#### 启用 ietf-system authentication feature

```bash
docker exec notconf sysrepoctl -c ietf-system -e authentication
docker exec notconf sysrepoctl -c ietf-system -e local-users
```

验证:

```bash
docker exec notconf sysrepoctl -l | grep "ietf-system "
```

末尾应显示 `authentication local-users`。

---

### 4. 启动密码同步插件

插件已在容器内 `/yang-modules/pw-sync.py`(通过挂载进入)。

**启动**(只需一次,容器重启后会自动启动):

```bash
docker exec -d notconf python3 /yang-modules/pw-sync.py
```

验证:

```bash
docker exec notconf ps aux | grep pw-sync
```

应看到 `python3 /yang-modules/pw-sync.py` 进程在运行。

> 如果容器重启,插件会自动从 `/run.sh` 启动,无需手动操作。

---

### 5. 安装并启动 NETCONF Tester

在 **Windows** 中(不是 WSL),打开 **Git Bash** 或 **PowerShell**:

```bash
cd "C:\Users\你的用户名\Desktop\netconf-test\netconf-tester"
npm install
npm run dev
```

首次 `npm install` 可能需要 2-5 分钟。等 Electron 窗口弹出即成功。

---

### 6. 验证

1. 应用默认参数: `127.0.0.1:830` / `admin` / `admin`
2. 点 **🔌 建立连接**
3. 连接成功后,左侧点 **⚡ RPC 调试**
4. 选 **📋 Get Config** → **📨 发送 RPC**
5. 右侧应返回 XML 响应

**测试密码同步(验证插件):**

1. 选 **⚙️ 自定义** → 粘贴以下内容:

```xml
<edit-config>
  <target><running/></target>
  <config>
    <system xmlns="urn:ietf:params:xml:ns:yang:ietf-system">
      <authentication>
        <user xmlns:ns0="urn:ietf:params:xml:ns:netconf:base:1.0" ns0:operation="merge">
          <name>admin</name>
          <password>$0$MyTestPass</password>
        </user>
      </authentication>
    </system>
  </config>
</edit-config>
```

2. 发送后收到 `<ok/>` 即成功
3. 断开 → 密码改 `MyTestPass` → 重新连接(验证 SSH 密码同步)

---

## 使用指南

### 连接设备

- **快速连接**:连接过的账号会自动保存到"快速连接"列表,点击即可一键连接
- **手动连接**:输入 Host / Port / Username / Password,点"建立连接"
- **删除保存**:快速连接列表中 🗑 图标删除

### 发送 RPC

- **预设模板**:Get Config / Get / Get Schema / Lock / Unlock / Edit Config
- **自定义**:选 ⚙️,在编辑器中自由编写 XML(只需写 `<rpc>` 内部内容,自动包装)
- **发送**:⌘/Ctrl+Enter 或点"发送 RPC"
- **查看完整报文**:点请求区"完整 RPC"按钮查看带 message-id 的完整 XML

### 管理模板

- **保存模板**:编辑好 XML → 点请求区 **💾 存为模板** → 输入名称 → Enter
- **加载模板**:左侧 ⭐ 我的模板区 → 点击模板名
- **重命名**:双击模板名 或 点 ✏️ 图标
- **删除**:🗑 图标
- **搜索**:模板区搜索框按名称过滤

### 修改 NETCONF 登录密码

方式一(推荐,有插件自动同步):

```xml
<edit-config>
  <target><running/></target>
  <config>
    <system xmlns="urn:ietf:params:xml:ns:yang:ietf-system">
      <authentication>
        <user xmlns:ns0="urn:ietf:params:xml:ns:netconf:base:1.0" ns0:operation="merge">
          <name>admin</name>
          <password>$0$新密码</password>
        </user>
      </authentication>
    </system>
  </config>
</edit-config>
```

方式二(直接改 SSH 认证,不需要插件):

```xml
<edit-config>
  <target><running/></target>
  <config>
    <netconf-server xmlns="urn:ietf:params:xml:ns:yang:ietf-netconf-server">
      <listen><endpoints><endpoint>
        <name>default-ssh</name>
        <ssh><ssh-server-parameters><client-authentication><users>
          <user xmlns:nc="urn:ietf:params:xml:ns:netconf:base:1.0" nc:operation="merge">
            <name>admin</name>
            <password>$0$新密码</password>
          </user>
        </users></client-authentication></ssh-server-parameters></ssh>
      </endpoint></endpoints></listen>
    </netconf-server>
  </config>
</edit-config>
```

> ⚠️ 密码必须带 `$0$` 前缀表示明文,如 `$0$MyNewPass`。

---

## 目录结构

```
Desktop/netconf-test/
├── netconf-tester/                  # ★ Electron 应用(传输到新电脑的核心)
│   ├── src/
│   │   ├── main/                    # 主进程(Node.js + ssh2)
│   │   │   ├── index.ts             # 窗口创建 + IPC
│   │   │   ├── netconf/             # NETCONF 协议实现
│   │   │   │   ├── client.ts        # SSH + subsys + hello + RPC
│   │   │   │   ├── framing.ts       # EOM 分帧(]]>]]>)
│   │   │   │   └── rpc.ts           # RPC 模板生成器
│   │   │   ├── ipc/handlers.ts      # IPC 处理(连接/发RPC/历史/模板/服务器)
│   │   │   └── db/index.ts          # electron-store 持久化
│   │   ├── preload/index.ts         # contextBridge 安全桥接
│   │   └── renderer/                # React 渲染层
│   │       ├── App.tsx              # 主布局
│   │       ├── components/          # 6 个功能面板
│   │       │   ├── Navbar.tsx       # 自定义标题栏
│   │       │   ├── Sidebar.tsx      # 左侧图标导航
│   │       │   ├── ConnectPanel.tsx  # 连接管理 + 快速连接
│   │       │   ├── RpcPanel.tsx     # ★ RPC 调试(核心)
│   │       │   ├── CapabilitiesView.tsx
│   │       │   └── MonacoEditor.tsx # XML 编辑器(本地打包)
│   │       ├── hooks/useNetconf.ts  # 状态管理
│   │       └── styles/              # Cherry Studio 风格
│   ├── package.json
│   ├── electron.vite.config.ts
│   └── tsconfig*.json
│
├── notconf-yang/                    # ★ notconf 扩展模块(也需要传输)
│   ├── ietf-system.yang             # ietf-system YANG 模型
│   ├── ietf-inet-types.yang         # 依赖模块
│   ├── ietf-yang-types.yang         # 依赖模块
│   ├── iana-crypt-hash.yang         # 依赖模块
│   ├── pw-sync.py                   # ★ 密码同步插件(事件驱动)
│   ├── reset-pw.py                  # 密码重置工具
│   └── check-sync.py                # 同步状态检查
└── .wslconfig                       # WSL 保活配置(放 C:\Users\用户名\)
```

---

## 常见问题

### Q: 连接不上 notconf(ECONNREFUSED 830)

```bash
# 在 WSL 里检查容器状态
docker ps --filter name=notconf

# 如果挂了,重建
docker rm -f notconf
docker run -d --name notconf --restart unless-stopped -p 830:830 -p 8080:80 \
  -v /mnt/c/Users/你的用户名/Desktop/netconf-test/notconf-yang:/yang-modules \
  ghcr.io/notconf/notconf:latest
```

等 10 秒让容器 healthy 后再连。

### Q: 改了密码后忘记新密码

用 reset-pw.py 重置:

```bash
docker exec notconf python3 /yang-modules/reset-pw.py
```

### Q: 插件没运行

```bash
# 手动启动
docker exec -d notconf python3 /yang-modules/pw-sync.py

# 设置插件自启(容器重启后自动运行)
docker exec notconf bash -c "grep -q 'pw-sync' /run.sh || sed -i '/^exec netopeer2/i python3 /yang-modules/pw-sync.py \&' /run.sh"
```

### Q: 应用打不开/白屏

检查 Node.js 版本:

```bash
node --version  # 需要 18+
npm install      # 重新安装依赖
npm run dev      # 启动
```

### Q: WSL 频繁重启导致连不上

检查 `.wslconfig` 是否存在,并且 `vmIdleTimeout` 已设置。
检查 Windows 计划任务 `WSL-KeepAlive` 是否在运行:

```powershell
Get-ScheduledTask -TaskName WSL-KeepAlive | Select State
```
