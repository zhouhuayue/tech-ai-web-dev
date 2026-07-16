<template>
  <div class="app-container">
    <!-- 背景层 -->
    <div class="bg-aurora"></div>
    <div class="bg-grid"></div>
    <div class="bg-orb orb-1"></div>
    <div class="bg-orb orb-2"></div>
    <div class="bg-orb orb-3"></div>
    <vue-particles id="tsparticles" :options="particlesOptions" />
    <div class="bg-noise"></div>

    <!-- 导航栏 -->
    <header class="navbar" :class="{ scrolled: isScrolled }">
      <div class="logo-container">
        <img class="logo-custom" src="/static/homeUI.svg" alt="AI 平台" />
        <div class="logo-text">AI 平台</div>
      </div>

      <nav class="nav-links">
        <a
          v-for="button in buttons"
          :key="button.id"
          class="nav-link"
          @click="navigateTo(button.path)"
        >
          {{ button.nav }}
        </a>
      </nav>

      <div
        class="quick-start-wrapper"
        @mouseenter="handleDropdownEnter"
        @mouseleave="handleDropdownLeave"
      >
        <button class="quick-start-btn">
          <span>快速上手</span>
          <span class="qs-arrow" :class="{ open: showDropdown }">▾</span>
        </button>
        <transition name="dropdown">
          <div v-if="showDropdown" class="dropdown-panel">
            <div class="feature-boxes">
              <div
                v-for="feature in features"
                :key="feature.id"
                class="feature-box"
                @mouseenter="setActiveFeature(feature)"
                @click="navigateTo(feature.path)"
              >
                <div class="feature-icon">{{ feature.icon }}</div>
                <h3>{{ feature.title }}</h3>
                <p>{{ feature.desc }}</p>
              </div>
            </div>
            <transition name="tutorial-fade">
              <div v-if="showTutorial" class="tutorial-container">
                <div class="tutorial-text">
                  <h2>{{ activeFeature.tutorialTitle }}</h2>
                  <div v-html="activeFeature.tutorialContent"></div>
                </div>
                <div class="tutorial-image">
                  <img
                    :src="activeFeature.tutorialImage"
                    :alt="activeFeature.tutorialTitle + '示意图'"
                  />
                </div>
              </div>
            </transition>
          </div>
        </transition>
      </div>
    </header>

    <main class="main-content">
      <!-- 英雄区 -->
      <section class="hero">
        <div class="hero-badge">
          <span class="badge-dot"></span>
          新一代企业级 AI 工作平台
        </div>

        <h1 class="main-title">
          <span class="title-line">探索 AI</span>
          <span class="title-line gradient-flow">无限可能</span>
        </h1>

        <p class="subtitle">
          一站式整合
          <span class="hl">智能对话</span>、<span class="hl">知识库</span>、<span class="hl">工作流编排</span>
          与<span class="hl">模型接入</span>，<br />
          让每一个想法都能快速落地为强大的 AI 应用。
        </p>

        <div class="action-buttons">
          <button class="action-btn primary" @click="navigateTo('chat')">
            <span class="btn-icon">💬</span>
            <span>立即开始对话</span>
            <span class="btn-shine"></span>
          </button>
          <button class="action-btn ghost" @click="navigateTo('project')">
            <span class="btn-icon">🛠️</span>
            <span>搭建工作流</span>
          </button>
        </div>

        <div class="stats">
          <div class="stat-item" v-for="s in stats" :key="s.label">
            <div class="stat-num">{{ s.value }}</div>
            <div class="stat-label">{{ s.label }}</div>
          </div>
        </div>

        <div class="scroll-hint" @click="scrollToFeatures">
          <span>探索全部能力</span>
          <span class="scroll-arrow">↓</span>
        </div>
      </section>

      <!-- 功能展示区 -->
      <section class="features-section" ref="featuresRef">
        <div class="section-head reveal">
          <span class="section-tag">核心能力</span>
          <h2 class="section-title">一个平台，覆盖 AI 全流程</h2>
          <p class="section-desc">从对话到部署，五大模块助你构建专属智能体系。</p>
        </div>

        <div class="feature-grid">
          <article
            v-for="(feature, i) in features"
            :key="feature.id"
            class="card reveal"
            :style="{ '--delay': i * 90 + 'ms' }"
            @mousemove="onTilt($event)"
            @mouseleave="resetTilt($event)"
            @click="navigateTo(feature.path)"
          >
            <div class="card-glow"></div>
            <div class="card-icon">{{ feature.icon }}</div>
            <h3 class="card-title">{{ feature.title }}</h3>
            <p class="card-desc">{{ feature.desc }}</p>
            <span class="card-link">
              进入 {{ feature.title }}
              <span class="card-arrow">→</span>
            </span>
          </article>
        </div>
      </section>

      <footer class="site-footer">
        <div class="footer-glow"></div>
        <p>© {{ year }} AI 平台 · 探索 AI 无限可能</p>
      </footer>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';

const showDropdown = ref(false);
const showTutorial = ref(false);
const isScrolled = ref(false);
const router = useRouter();
const year = new Date().getFullYear();
const featuresRef = ref(null);

let hideDropdownTimeout = null;
let hideTutorialTimeout = null;

const particlesOptions = ref({
  background: { color: { value: 'transparent' } },
  fpsLimit: 120,
  interactivity: {
    events: {
      onClick: { enable: true, mode: 'push' },
      onHover: { enable: true, mode: 'grab' },
    },
    modes: {
      push: { quantity: 4 },
      grab: { distance: 140, line_linked: { opacity: 0.7 } },
    },
  },
  particles: {
    color: {
      value: ['#38bdf8', '#d946ef', '#22d3ee'],
      animation: { enable: true, speed: 20, h: { enable: true, speed: 5 } },
    },
    links: {
      color: '#38bdf8',
      distance: 170,
      enable: true,
      opacity: 0.18,
      width: 1,
      animate: { enable: true, speed: 2 },
    },
    move: {
      direction: 'none',
      enable: true,
      speed: 0.9,
      random: true,
      straight: false,
      out_mode: 'out',
    },
    number: { density: { enable: true, area: 800 }, value: 55 },
    opacity: { value: 0.45, animation: { enable: true, speed: 2, minimumValue: 0.1 } },
    shape: { type: ['circle', 'triangle'] },
    size: { value: { min: 1, max: 3 }, animation: { enable: true, speed: 3, minimumValue: 0.5 } },
  },
  detectRetina: true,
});

const stats = ref([
  { value: '99.9%', label: '服务可用性' },
  { value: '5+', label: '核心能力模块' },
  { value: '∞', label: '应用想象空间' },
]);

const features = ref([
  {
    id: 1,
    icon: '💬',
    title: 'AI 对话',
    desc: '与智能 AI 进行自然交流',
    path: 'chat',
    tutorialTitle: 'AI 对话功能详解',
    tutorialContent: `
      <p>AI 对话功能提供了与先进人工智能的无缝交互体验。您可以：</p>
      <p>• <strong>多轮对话：</strong>保持上下文连贯性，进行深度讨论</p>
      <p>• <strong>多模态交流：</strong>支持文字、图片、语音等多种输入方式</p>
      <p>• <strong>智能记忆：</strong>AI 能够记住对话历史，提供个性化回复</p>
      <p>• <strong>专业领域：</strong>涵盖编程、写作、分析、创意等各个专业领域</p>
    `,
    tutorialImage: '/ai/static/home/chat.png',
  },
  {
    id: 2,
    icon: '📚',
    title: '知识库',
    desc: '管理您的知识资产',
    path: 'knowledge',
    tutorialTitle: '智能知识库管理',
    tutorialContent: `
      <p>构建您的专属知识库，让信息管理变得智能高效：</p>
      <p>• <strong>文档上传：</strong>支持 PDF、Word、Excel 等多种格式文件</p>
      <p>• <strong>智能索引：</strong>自动提取关键信息，建立知识图谱</p>
      <p>• <strong>语义搜索：</strong>基于内容理解的精准搜索功能</p>
      <p>• <strong>版本管理：</strong>跟踪文档变更，保持知识库的时效性</p>
    `,
    tutorialImage: '/ai/static/home/knowledge.png',
  },
  {
    id: 3,
    icon: '🛠️',
    title: '应用',
    desc: '创建应用搭建工作流',
    path: 'project',
    tutorialTitle: '应用工作流开发平台',
    tutorialContent: `
      <p>无需编程基础，轻松创建强大的 AI 应用：</p>
      <p>• <strong>可视化编辑：</strong>拖拽式界面，直观的应用构建流程</p>
      <p>• <strong>模板库：</strong>丰富的行业模板，快速启动项目</p>
      <p>• <strong>API 集成：</strong>轻松接入第三方服务和数据源</p>
      <p>• <strong>一键部署：</strong>支持云端部署，随时随地访问您的应用</p>
    `,
    tutorialImage: '/ai/static/home/project.png',
  },
  {
    id: 4,
    icon: '🧠',
    title: '模型',
    desc: '接入自定义模型',
    path: 'model',
    tutorialTitle: '自定义模型接入使用',
    tutorialContent: `
      <p>打造专属的 AI 模型，满足特定业务需求：</p>
      <p>• <strong>数据准备：</strong>智能数据清洗和标注工具</p>
      <p>• <strong>模型选择：</strong>多种预训练模型可供选择和微调</p>
      <p>• <strong>训练监控：</strong>实时跟踪训练进度和性能指标</p>
      <p>• <strong>模型部署：</strong>一键部署到生产环境，支持 API 调用</p>
    `,
    tutorialImage: '/ai/static/home/AI.png',
  },
  {
    id: 5,
    icon: '🔌',
    title: 'MCP',
    desc: '接入自定义 MCP',
    path: 'MCP',
    tutorialTitle: '自定义 MCP 接入使用',
    tutorialContent: `
      <p>打造专属的 MCP，满足特定业务需求：</p>
      <p>• <strong>协议接入：</strong>标准化连接外部工具与数据</p>
      <p>• <strong>能力扩展：</strong>为智能体赋予更多实际操作能力</p>
      <p>• <strong>灵活编排：</strong>按需组合多种服务节点</p>
      <p>• <strong>安全可控：</strong>细粒度权限与调用审计</p>
    `,
    tutorialImage: '/ai/static/home/MCP.png',
  },
]);

const buttons = ref([
  { id: 1, text: '开始 AI 对话', nav: 'AI 对话', path: 'chat' },
  { id: 2, text: '浏览知识库', nav: '知识库', path: 'knowledge' },
  { id: 3, text: '搭建工作流', nav: '应用', path: 'project' },
  { id: 4, text: '接入模型', nav: '模型', path: 'model' },
  { id: 5, text: '接入 MCP', nav: 'MCP', path: 'MCP' },
]);

const defaultTutorial = {
  tutorialTitle: 'AI 对话功能详解',
  tutorialContent: features.value[0].tutorialContent,
  tutorialImage: '/ai/static/home/chat.png',
};

const activeFeature = ref(defaultTutorial);

const setActiveFeature = (feature) => {
  if (hideTutorialTimeout) clearTimeout(hideTutorialTimeout);
  showTutorial.value = true;
  activeFeature.value = {
    tutorialTitle: feature.tutorialTitle,
    tutorialContent: feature.tutorialContent,
    tutorialImage: feature.tutorialImage,
  };
};

const handleDropdownLeave = () => {
  if (hideDropdownTimeout) clearTimeout(hideDropdownTimeout);
  hideDropdownTimeout = setTimeout(() => {
    showDropdown.value = false;
    showTutorial.value = false;
  }, 150);
};

const handleDropdownEnter = () => {
  if (hideDropdownTimeout) {
    clearTimeout(hideDropdownTimeout);
    hideDropdownTimeout = null;
  }
  showDropdown.value = true;
};

const navigateTo = (path) => {
  const p = String(path || "").replace(/^\//, "");
  router.push(`/${p}`);
};

const scrollToFeatures = () => {
  featuresRef.value?.scrollIntoView({ behavior: 'smooth' });
};

// 卡片 3D 倾斜
const onTilt = (e) => {
  const card = e.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const rx = ((y - rect.height / 2) / rect.height) * -10;
  const ry = ((x - rect.width / 2) / rect.width) * 10;
  card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-6px)`;
  card.style.setProperty('--mx', `${(x / rect.width) * 100}%`);
  card.style.setProperty('--my', `${(y / rect.height) * 100}%`);
};

const resetTilt = (e) => {
  e.currentTarget.style.transform = '';
};

const handleScroll = () => {
  isScrolled.value = window.scrollY > 20;
};

let observer = null;
onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true });
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add('in-view');
      });
    },
    { threshold: 0.12 }
  );
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll);
  observer?.disconnect();
});
</script>

<style scoped>
/* ===== 基础 ===== */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

.app-container {
  position: relative;
  min-height: 100vh;
  overflow-x: hidden;
  color: #e7eefc;
  font-family: 'Inter', 'PingFang SC', 'Microsoft YaHei', 'Roboto', sans-serif;
  background:
    radial-gradient(1200px 700px at 80% -10%, rgba(56, 189, 248, 0.12), transparent 60%),
    radial-gradient(1000px 700px at 0% 10%, rgba(217, 70, 239, 0.14), transparent 55%),
    linear-gradient(160deg, #0a0613 0%, #170b2b 45%, #09040f 100%);
  cursor: url('/static/cursor1.png') 6 6, auto;
}

.app-container button,
.app-container a,
.app-container .card,
.app-container .feature-box {
  cursor: url('/static/cursor2.png') 6 6, pointer;
}

/* ===== 背景层 ===== */
.bg-aurora {
  position: fixed;
  inset: -20%;
  z-index: 0;
  background:
    radial-gradient(40% 35% at 20% 30%, rgba(56, 189, 248, 0.22), transparent 70%),
    radial-gradient(35% 30% at 80% 20%, rgba(217, 70, 239, 0.22), transparent 70%),
    radial-gradient(45% 40% at 60% 80%, rgba(34, 211, 238, 0.16), transparent 70%);
  filter: blur(30px);
  animation: auroraMove 18s ease-in-out infinite alternate;
  pointer-events: none;
}

@keyframes auroraMove {
  0% { transform: translate3d(0, 0, 0) scale(1); }
  100% { transform: translate3d(-3%, 4%, 0) scale(1.08); }
}

.bg-grid {
  position: fixed;
  inset: 0;
  z-index: 1;
  background-image:
    linear-gradient(rgba(120, 180, 255, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(120, 180, 255, 0.05) 1px, transparent 1px);
  background-size: 46px 46px;
  mask-image: radial-gradient(circle at 50% 30%, #000 0%, transparent 80%);
  -webkit-mask-image: radial-gradient(circle at 50% 30%, #000 0%, transparent 80%);
  pointer-events: none;
}

.bg-orb {
  position: fixed;
  border-radius: 50%;
  filter: blur(90px);
  z-index: 1;
  pointer-events: none;
  opacity: 0.55;
}
.orb-1 {
  width: 520px; height: 520px; top: -160px; left: -140px;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.55), transparent 70%);
  animation: float1 16s ease-in-out infinite alternate;
}
.orb-2 {
  width: 560px; height: 560px; bottom: -220px; right: -160px;
  background: radial-gradient(circle, rgba(217, 70, 239, 0.5), transparent 70%);
  animation: float2 20s ease-in-out infinite alternate;
}
.orb-3 {
  width: 360px; height: 360px; top: 40%; left: 55%;
  background: radial-gradient(circle, rgba(34, 211, 238, 0.4), transparent 70%);
  animation: float1 22s ease-in-out infinite alternate;
}
@keyframes float1 { to { transform: translate(40px, 50px); } }
@keyframes float2 { to { transform: translate(-50px, -40px); } }

.bg-noise {
  position: fixed;
  inset: 0;
  z-index: 1;
  opacity: 0.04;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}

#tsparticles {
  position: fixed;
  inset: 0;
  z-index: 2;
  pointer-events: none;
}

/* ===== 导航栏 ===== */
.navbar {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.9rem 2.5rem;
  background: rgba(9, 14, 30, 0.35);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid rgba(120, 180, 255, 0.08);
  transition: all 0.35s ease;
}
.navbar.scrolled {
  background: rgba(9, 14, 30, 0.7);
  border-bottom-color: rgba(120, 180, 255, 0.18);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.35);
  padding-top: 0.7rem;
  padding-bottom: 0.7rem;
}

.logo-container {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.logo-custom {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow: 0 0 18px rgba(56, 189, 248, 0.25);
}
.logo-text {
  font-size: 1.55rem;
  font-weight: 800;
  letter-spacing: 1px;
  background: linear-gradient(90deg, #7dd3fc, #f0abfc, #67e8f9);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: logoGradient 4s ease-in-out infinite;
}
@keyframes logoGradient {
  0%, 100% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
}

.nav-links {
  display: flex;
  gap: 0.5rem;
}
.nav-link {
  position: relative;
  padding: 0.45rem 0.9rem;
  font-size: 0.95rem;
  font-weight: 500;
  color: #aebbd6;
  border-radius: 8px;
  transition: color 0.25s ease, background 0.25s ease;
}
.nav-link::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 4px;
  width: 0;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, #38bdf8, #d946ef);
  transition: all 0.25s ease;
  transform: translateX(-50%);
}
.nav-link:hover {
  color: #fff;
  background: rgba(120, 180, 255, 0.08);
}
.nav-link:hover::after { width: 60%; }

.quick-start-wrapper { position: relative; }
.quick-start-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.6rem 1.25rem;
  border: none;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.95rem;
  color: #04111f;
  background: linear-gradient(120deg, #38bdf8, #d946ef);
  box-shadow: 0 6px 22px rgba(56, 189, 248, 0.35);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}
.quick-start-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 30px rgba(217, 70, 239, 0.45);
}
.qs-arrow { transition: transform 0.3s ease; font-size: 0.8rem; }
.qs-arrow.open { transform: rotate(180deg); }

/* 下拉面板 */
.dropdown-enter-active,
.dropdown-leave-active {
  transition: all 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}
.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-12px) scale(0.98);
}
.dropdown-panel {
  position: absolute;
  top: calc(100% + 12px);
  right: 0;
  width: 920px;
  max-width: 86vw;
  background: rgba(13, 20, 40, 0.92);
  backdrop-filter: blur(16px);
  border-radius: 16px;
  border: 1px solid rgba(120, 180, 255, 0.18);
  overflow: hidden;
  z-index: 100;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
}
.dropdown-panel::before {
  content: '';
  position: absolute;
  top: -9px;
  right: 28px;
  width: 18px;
  height: 18px;
  background: rgba(13, 20, 40, 0.92);
  border-top: 1px solid rgba(120, 180, 255, 0.18);
  border-left: 1px solid rgba(120, 180, 255, 0.18);
  transform: rotate(45deg);
}
.feature-boxes {
  display: flex;
  gap: 0.6rem;
  padding: 1.25rem;
  border-bottom: 1px solid rgba(120, 180, 255, 0.08);
}
.feature-box {
  flex: 1;
  min-width: 150px;
  padding: 1.1rem;
  text-align: center;
  border-radius: 12px;
  background: rgba(120, 150, 220, 0.06);
  border: 1px solid transparent;
  transition: all 0.3s ease;
  position: relative;
  overflow: hidden;
}
.feature-box::before {
  content: '';
  position: absolute;
  top: 0; left: -120%;
  width: 100%; height: 100%;
  background: linear-gradient(90deg, transparent, rgba(56, 189, 248, 0.12), transparent);
  transition: left 0.6s ease;
}
.feature-box:hover::before { left: 120%; }
.feature-box:hover {
  background: rgba(120, 150, 220, 0.12);
  border-color: rgba(56, 189, 248, 0.3);
  transform: translateY(-4px);
  box-shadow: 0 10px 24px rgba(56, 189, 248, 0.15);
}
.feature-icon {
  width: 3rem; height: 3rem;
  margin: 0 auto 0.75rem;
  display: flex; align-items: center; justify-content: center;
  font-size: 1.4rem;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.25), rgba(217, 70, 239, 0.25));
  border: 1px solid rgba(120, 180, 255, 0.25);
}
.feature-box h3 {
  margin-bottom: 0.35rem;
  font-size: 1.05rem;
  color: #7dd3fc;
}
.feature-box p {
  color: #9fb0d0;
  font-size: 0.82rem;
  line-height: 1.5;
}
.tutorial-container {
  display: flex;
  align-items: center;
  padding: 1.6rem 1.8rem;
  gap: 1.5rem;
}
.tutorial-text { flex: 1; color: #cfdcf2; }
.tutorial-text h2 {
  margin-bottom: 0.9rem;
  font-size: 1.3rem;
  color: #8ddbff;
}
.tutorial-text :deep(p) { margin-bottom: 0.55rem; line-height: 1.6; font-size: 0.9rem; }
.tutorial-text :deep(strong) { color: #b9c8ff; }
.tutorial-image img {
  max-width: 320px;
  border-radius: 12px;
  border: 1px solid rgba(120, 180, 255, 0.2);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
}
.tutorial-fade-enter-active,
.tutorial-fade-leave-active { transition: opacity 0.3s ease; }
.tutorial-fade-enter-from,
.tutorial-fade-leave-to { opacity: 0; }

/* ===== 主内容 ===== */
.main-content {
  position: relative;
  z-index: 10;
}

/* 英雄区 */
.hero {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 8rem 1.5rem 4rem;
}
.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 1rem;
  margin-bottom: 1.8rem;
  font-size: 0.85rem;
  color: #bcd2f5;
  background: rgba(120, 180, 255, 0.08);
  border: 1px solid rgba(120, 180, 255, 0.22);
  border-radius: 999px;
  backdrop-filter: blur(6px);
  animation: fadeUp 0.8s ease-out both;
}
.badge-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  background: #38f0c8;
  box-shadow: 0 0 10px #38f0c8;
  animation: pulseDot 1.6s ease-in-out infinite;
}
@keyframes pulseDot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.7); }
}

.main-title {
  font-size: clamp(2.8rem, 7vw, 5.5rem);
  font-weight: 900;
  line-height: 1.05;
  letter-spacing: 1px;
  margin-bottom: 1.6rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.title-line {
  background: linear-gradient(90deg, #ffffff, #cfe0ff);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: fadeUp 0.9s ease-out both;
}
.title-line.gradient-flow {
  background: linear-gradient(90deg, #38bdf8, #d946ef, #22d3ee, #38bdf8);
  background-size: 250% auto;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: fadeUp 0.9s ease-out both, flowText 5s linear infinite;
  text-shadow: 0 0 40px rgba(56, 189, 248, 0.25);
}
@keyframes flowText { to { background-position: 250% center; } }

.subtitle {
  max-width: 720px;
  font-size: clamp(1rem, 2vw, 1.2rem);
  line-height: 1.8;
  color: #a9bad8;
  margin-bottom: 2.6rem;
  animation: fadeUp 1s ease-out 0.15s both;
}
.subtitle .hl {
  color: #7dd3fc;
  font-weight: 600;
}

.action-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 1.1rem;
  justify-content: center;
  margin-bottom: 3.5rem;
  animation: fadeUp 1s ease-out 0.3s both;
}
.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.95rem 2rem;
  font-size: 1.05rem;
  font-weight: 600;
  border-radius: 12px;
  border: 1px solid transparent;
  position: relative;
  overflow: hidden;
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}
.action-btn .btn-icon { font-size: 1.15rem; }
.action-btn.primary {
  color: #04111f;
  background: linear-gradient(120deg, #38bdf8, #d946ef);
  box-shadow: 0 10px 30px rgba(56, 189, 248, 0.35);
}
.action-btn.primary:hover {
  transform: translateY(-3px);
  box-shadow: 0 16px 40px rgba(217, 70, 239, 0.5);
}
.btn-shine {
  position: absolute;
  top: 0; left: -130%;
  width: 60%; height: 100%;
  background: linear-gradient(120deg, transparent, rgba(255, 255, 255, 0.55), transparent);
  transform: skewX(-20deg);
  transition: left 0.7s ease;
}
.action-btn.primary:hover .btn-shine { left: 140%; }
.action-btn.ghost {
  color: #dbe7ff;
  background: rgba(120, 180, 255, 0.06);
  border-color: rgba(120, 180, 255, 0.28);
  backdrop-filter: blur(6px);
}
.action-btn.ghost:hover {
  transform: translateY(-3px);
  border-color: rgba(56, 189, 248, 0.55);
  box-shadow: 0 10px 28px rgba(56, 189, 248, 0.2);
}

.stats {
  display: flex;
  gap: 3rem;
  margin-bottom: 3rem;
  animation: fadeUp 1s ease-out 0.45s both;
}
.stat-item { text-align: center; }
.stat-num {
  font-size: 2rem;
  font-weight: 800;
  background: linear-gradient(90deg, #7dd3fc, #f0abfc);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.stat-label {
  font-size: 0.82rem;
  color: #8da0c2;
  margin-top: 0.25rem;
}

.scroll-hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  color: #8da0c2;
  animation: fadeUp 1s ease-out 0.6s both;
}
.scroll-arrow {
  font-size: 1.2rem;
  animation: bounce 1.8s ease-in-out infinite;
}
@keyframes bounce {
  0%, 100% { transform: translateY(0); opacity: 0.6; }
  50% { transform: translateY(8px); opacity: 1; }
}

/* 功能展示 */
.features-section {
  padding: 5rem 1.5rem 4rem;
  max-width: 1180px;
  margin: 0 auto;
}
.section-head {
  text-align: center;
  margin-bottom: 3rem;
}
.section-tag {
  display: inline-block;
  padding: 0.3rem 0.9rem;
  font-size: 0.8rem;
  letter-spacing: 2px;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 999px;
  margin-bottom: 1rem;
}
.section-title {
  font-size: clamp(1.8rem, 4vw, 2.6rem);
  font-weight: 800;
  color: #eaf1ff;
  margin-bottom: 0.8rem;
}
.section-desc {
  color: #98a9c8;
  font-size: 1.05rem;
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1.4rem;
}
.card {
  position: relative;
  padding: 2rem 1.6rem;
  border-radius: 18px;
  background: linear-gradient(160deg, rgba(22, 31, 58, 0.7), rgba(13, 19, 38, 0.7));
  border: 1px solid rgba(120, 180, 255, 0.12);
  backdrop-filter: blur(10px);
  transition: transform 0.18s ease, border-color 0.3s ease, box-shadow 0.3s ease;
  transform-style: preserve-3d;
  overflow: hidden;
}
.card-glow {
  position: absolute;
  inset: 0;
  opacity: 0;
  background: radial-gradient(circle at var(--mx, 50%) var(--my, 50%), rgba(56, 189, 248, 0.18), transparent 55%);
  transition: opacity 0.3s ease;
  pointer-events: none;
}
.card:hover {
  border-color: rgba(56, 189, 248, 0.4);
  box-shadow: 0 24px 50px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(56, 189, 248, 0.1);
}
.card:hover .card-glow { opacity: 1; }
.card-icon {
  width: 3.4rem; height: 3.4rem;
  display: flex; align-items: center; justify-content: center;
  font-size: 1.7rem;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(217, 70, 239, 0.22));
  border: 1px solid rgba(120, 180, 255, 0.25);
  margin-bottom: 1.2rem;
  transition: transform 0.3s ease;
}
.card:hover .card-icon { transform: translateY(-3px) scale(1.06); }
.card-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: #eaf1ff;
  margin-bottom: 0.5rem;
}
.card-desc {
  font-size: 0.92rem;
  line-height: 1.6;
  color: #9bacca;
  margin-bottom: 1.3rem;
}
.card-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: #7dd3fc;
}
.card-arrow { transition: transform 0.3s ease; }
.card:hover .card-arrow { transform: translateX(5px); }

/* 滚动揭示 */
.reveal {
  opacity: 0;
  transform: translateY(30px);
  transition: opacity 0.7s ease, transform 0.7s ease;
  transition-delay: var(--delay, 0ms);
}
.reveal.in-view {
  opacity: 1;
  transform: translateY(0);
}

/* 页脚 */
.site-footer {
  position: relative;
  text-align: center;
  padding: 2.5rem 1rem 3rem;
  color: #7e90b2;
  font-size: 0.85rem;
  border-top: 1px solid rgba(120, 180, 255, 0.08);
}
.footer-glow {
  position: absolute;
  top: -1px; left: 50%;
  transform: translateX(-50%);
  width: 50%; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(56, 189, 248, 0.6), transparent);
}

@keyframes fadeUp {
  from { opacity: 0; transform: translateY(26px); }
  to { opacity: 1; transform: translateY(0); }
}

/* 响应式 */
@media (max-width: 820px) {
  .nav-links { display: none; }
  .navbar { padding: 0.8rem 1.2rem; }
  .stats { gap: 1.8rem; }
  .tutorial-image { display: none; }
}
</style>
