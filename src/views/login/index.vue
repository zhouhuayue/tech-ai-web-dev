<template>
  <div class="login-page">
    <div class="login-bg-aurora"></div>
    <div class="login-bg-grid"></div>
    <div class="login-orb orb-a"></div>
    <div class="login-orb orb-b"></div>

    <div class="login-shell">
      <aside class="login-brand">
        <div class="brand-top">
          <img class="brand-logo" src="/static/homeUI.svg" alt="AI 平台" />
          <span class="brand-name">AI 平台</span>
        </div>
        <h1 class="brand-title">
          探索 AI<br /><span class="brand-grad">无限可能</span>
        </h1>
        <p class="brand-desc">
          一站式整合智能对话、知识库、工作流编排与模型接入，<br />
          让每一个想法都能快速落地为强大的 AI 应用。
        </p>
        <ul class="brand-points">
          <li><span class="dot"></span>多轮智能对话与多模态交互</li>
          <li><span class="dot"></span>企业知识库与语义检索</li>
          <li><span class="dot"></span>可视化工作流与模型接入</li>
        </ul>
      </aside>

      <a-card :bordered="false" class="login-card">
        <div class="login-card-head">
          <h2>欢迎回来 👋</h2>
          <p>鉴权已关闭，推荐直接进入；账号登录仅在后端可用时可选</p>
        </div>
        <a-tabs v-model:activeKey="activeKey" centered>
        <a-tab-pane key="login" tab="登录">
          <a-form
            :model="loginForm"
            @finish="handleLogin"
            layout="vertical"
            class="login-form"
          >
            <a-form-item
              label="用户名"
              name="nickname"
              :rules="[{ required: true, message: '请输入用户名!' }]"
            >
              <a-input
                v-model:value="loginForm.nickname"
                placeholder="请输入用户名"
              >
                <template #prefix>
                  <UserOutlined />
                </template>
              </a-input>
            </a-form-item>

            <a-form-item
              label="密码"
              name="password"
              :rules="[{ required: true, message: '请输入密码!' }]"
            >
              <a-input-password
                v-model:value="loginForm.password"
                placeholder="请输入密码"
              >
                <template #prefix>
                  <LockOutlined />
                </template>
              </a-input-password>
            </a-form-item>

            <a-form-item>
              <a-button
                type="primary"
                html-type="button"
                block
                @click="skipLogin"
              >
                跳过登录，直接进入
              </a-button>
              <a-button
                html-type="submit"
                block
                style="margin-top: 8px"
                :loading="loading.login"
              >
                账号登录
              </a-button>
            </a-form-item>

            <div class="form-actions">
              <a-button type="link" @click="activeKey = 'register'"
                >注册账号</a-button
              >
              <a-button type="link" @click="activeKey = 'forgotPassword'"
                >忘记密码</a-button
              >
            </div>
          </a-form>
        </a-tab-pane>

        <a-tab-pane key="register" tab="注册">
          <a-form
            :model="registerForm"
            @finish="handleRegister"
            layout="vertical"
            class="register-form"
          >
            <a-form-item
              label="用户名"
              name="nickname"
              :rules="[{ required: true, message: '请设置用户名!' }]"
            >
              <a-input
                v-model:value="registerForm.nickname"
                placeholder="请设置用户名"
              >
                <template #prefix>
                  <UserOutlined />
                </template>
              </a-input>
            </a-form-item>

            <a-form-item
              label="邮箱"
              name="email"
              :rules="[
                { required: true, message: '请输入邮箱地址!' },
                { type: 'email', message: '请输入有效的邮箱地址!' },
              ]"
            >
              <a-input
                v-model:value="registerForm.email"
                placeholder="请输入邮箱"
              >
                <template #prefix>
                  <MailOutlined />
                </template>
              </a-input>
            </a-form-item>

            <a-form-item
              label="手机号"
              name="phoneNumber"
              :rules="[
                { required: true, message: '请输入手机号!' },
                // 示例：简单的中国手机号正则，可根据实际需求调整
                { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号!' },
              ]"
            >
              <a-input
                v-model:value="registerForm.phoneNumber"
                placeholder="请输入手机号"
              >
                <template #prefix>
                  <MobileOutlined />
                </template>
              </a-input>
            </a-form-item>
            <a-form-item
              label="密码"
              name="password"
              :rules="[{ required: true, message: '请设置密码!' }]"
            >
              <a-input-password
                v-model:value="registerForm.password"
                placeholder="请设置密码"
              >
                <template #prefix>
                  <LockOutlined />
                </template>
              </a-input-password>
            </a-form-item>

            <a-form-item
              label="确认密码"
              name="confirmPassword"
              :rules="[
                { required: true, message: '请确认密码!' },
                { validator: validateConfirmPassword, trigger: 'blur' },
              ]"
            >
              <a-input-password
                v-model:value="registerForm.confirmPassword"
                placeholder="请再次输入密码"
              >
                <template #prefix>
                  <LockOutlined />
                </template>
              </a-input-password>
            </a-form-item>

            <a-form-item>
              <a-button
                type="primary"
                html-type="submit"
                block
                :loading="loading.register"
              >
                注册
              </a-button>
            </a-form-item>

            <div class="form-actions">
              <a-button type="link" @click="activeKey = 'login'"
                >已有账号？去登录</a-button
              >
            </div>
          </a-form>
        </a-tab-pane>

        <a-tab-pane key="forgotPassword" tab="忘记密码">
          <a-form
            v-if="!showResetForm"
            :model="forgotPasswordForm"
            @finish="requestPasswordResetCode"
            layout="vertical"
            class="forgot-password-form"
          >
            <a-form-item
              label="注册邮箱"
              name="contact"
              :rules="[{ required: true, message: '请输入注册邮箱!' }]"
            >
              <a-input
                v-model:value="forgotPasswordForm.contact"
                placeholder="请输入注册邮箱"
              >
                <template #prefix>
                  <!-- <MailOutlined v-if="isEmail(forgotPasswordForm.contact)" />
                  <MobileOutlined v-else /> -->
                  <MailOutlined />
                </template>
              </a-input>
            </a-form-item>

            <a-form-item>
              <a-button
                type="primary"
                html-type="submit"
                block
                :loading="loading.sendingCode || countdown > 0"
                :disabled="countdown > 0"
              >
                {{ countdown > 0 ? `${countdown} 秒后重发` : '发送验证码' }}
              </a-button>
            </a-form-item>

            <div class="form-actions">
              <a-button type="link" @click="activeKey = 'login'"
                >返回登录</a-button
              >
            </div>
          </a-form>

          <!-- 步骤2: 输入验证码和新密码 -->
          <a-form
            v-else
            :model="forgotPasswordForm"
            @finish="resetPasswordWithVerification"
            layout="vertical"
            class="forgot-password-form"
          >
            <a-form-item
              label="验证码"
              name="verificationCode"
              :rules="[{ required: true, message: '请输入验证码!' }]"
            >
              <a-input
                v-model:value="forgotPasswordForm.verificationCode"
                placeholder="请输入收到的验证码"
              >
                <template #prefix>
                  <MailOutlined />
                </template>
              </a-input>
            </a-form-item>

            <a-form-item
              label="新密码"
              name="newPassword"
              :rules="[
                { required: true, message: '请设置新密码!' },
                { validator: validateNewPassword, trigger: 'blur' },
              ]"
            >
              <a-input-password
                v-model:value="forgotPasswordForm.newPassword"
                placeholder="请设置新密码"
              >
                <template #prefix>
                  <LockOutlined />
                </template>
              </a-input-password>
            </a-form-item>

            <a-form-item
              label="确认新密码"
              name="confirmNewPassword"
              :rules="[
                { required: true, message: '请再次输入新密码!' },
                { validator: validateConfirmNewPassword, trigger: 'blur' },
              ]"
            >
              <a-input-password
                v-model:value="forgotPasswordForm.confirmNewPassword"
                placeholder="请再次输入新密码"
              >
                <template #prefix>
                  <LockOutlined />
                </template>
              </a-input-password>
            </a-form-item>

            <a-form-item>
              <a-button
                type="primary"
                html-type="submit"
                block
                :loading="loading.resettingPassword"
              >
                重置密码
              </a-button>
            </a-form-item>

            <div class="form-actions">
              <a-button type="link" @click="showResetForm = false; countdown = 0;"
                >重新发送验证码</a-button
              >
              <a-button type="link" @click="activeKey = 'login'"
                >返回登录</a-button
              >
            </div>
          </a-form>
        </a-tab-pane>
        </a-tabs>
      </a-card>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from "vue";
import { message } from "ant-design-vue";
import {
  UserOutlined,
  LockOutlined,
  MailOutlined,
  MobileOutlined,
} from "@ant-design/icons-vue";
import agent from '@/api/agent'; 
import { useRouter } from 'vue-router';
const router = useRouter();

const activeKey = ref("login");

const loading = reactive({
  login: false,
  register: false,
  forgotPassword: false,
});

const loginForm = reactive({
  nickname: "",
  password: "",
});

// 注册表单数据
const registerForm = reactive({
  nickname: "",
  email: "", 
  phoneNumber: "",
  password: "",
  confirmPassword: "",
});

const forgotPasswordForm = reactive({
  contact: "", // 邮箱或手机号
  verificationCode: "", // 验证码
  newPassword: "", // 新密码
  confirmNewPassword: "", // 确认新密码
});

const showResetForm = ref(false); // 控制是否显示验证码和新密码输入框
const countdown = ref(0); // 验证码倒计时

let countdownTimer = null; // 倒计时计时器

// --- 表单提交处理函数 ---

const enterAsDev = () => {
  localStorage.setItem("userId", localStorage.getItem("userId") || "dev");
  localStorage.setItem("nickname", localStorage.getItem("nickname") || "dev");
  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
};

const skipLogin = () => {
  enterAsDev();
  message.success("已以开发身份进入");
  router.push({ name: "home" });
};

const handleLogin = async (values) => {
  loading.login = true;
  try {
    const response = await agent.account.login(values); 
    if (response.code === 200) { 
      // 保存用户身份：会话跨设备同步按 userId 归档
      const user = response.data || {};
      const uid = user.uId ?? user.uid ?? user.UId ?? "";
      if (uid) localStorage.setItem("userId", String(uid));
      else enterAsDev();
      if (user.nickname) localStorage.setItem("nickname", String(user.nickname));
      // 清掉历史 JWT 残留（平台已不再使用 token / refreshToken）
      localStorage.removeItem("token");
      localStorage.removeItem("refreshToken");

      message.success("登录成功！");
      router.push({ name: 'home' }); 
    } else {
      message.error(response.msg || response.message || "登录失败，请检查用户名和密码。"); 
    }
  } catch (error) {
    console.error("登录请求出错:", error);
    const tip =
      error instanceof Error && error.message
        ? error.message
        : "登录请求出错，请稍后再试";
    message.error(`${tip}。可点「跳过登录，直接进入」。`);
  } finally {
    loading.login = false;
  }
};

const handleRegister = async (values) => {
  loading.register = true;
  try {
    const registerBody = {
      nickname: values.nickname,
      email: values.email,
      phoneNumber: values.phoneNumber,
      password: values.password,
      // confirmPassword 
    };
    const response = await agent.account.register(registerBody); 
    if (response.code === 200) {
      message.success("注册成功，请登录！");
      activeKey.value = "login"; 
    } else {
      message.error(response.message || "注册失败，请检查填写信息。");
    }
  } catch (error) {
    console.error("注册请求出错:", error);
    message.error("注册请求出错，请稍后再试。");
  } finally {
    loading.register = false;
  }
};

const requestPasswordResetCode = async (values) => {
  loading.sendingCode = true;
  try {
    const retrieveBody = {};
    if (isEmail(values.contact)) {
      retrieveBody.email = values.contact;
    } else {
      retrieveBody.phoneNumber = values.contact;
    }

    const response = await agent.account.retrievePassword(retrieveBody); 
    if (response.code === 200) {
      message.success("验证码已发送");
      showResetForm.value = true; // 显示验证码和新密码输入框
      startCountdown(60); // 开始60秒倒计时
    } else {
      message.error(response.message || "发送验证码失败，请检查输入。");
    }
  } catch (error) {
    console.error("请求发送验证码出错:", error);
    message.error("请求发送验证码出错，请稍后再试。");
  } finally {
    loading.sendingCode = false;
  }
};

// 使用验证码重置密码的逻辑
const resetPasswordWithVerification = async (values) => {
  loading.resettingPassword = true;
  try {
    const resetBody = {
      email: values.contact, // 邮箱或手机号
      verificationCode: values.verificationCode,
      newPassword: values.newPassword,
    };

    const response = await agent.account.resetPassword(resetBody);
    if (response.code === 200) {
      message.success("密码重置成功，请使用新密码登录！");
      activeKey.value = "login"; // 重置成功后返回登录页面
      showResetForm.value = false; // 隐藏重置密码表单
      // 清空表单数据，防止下次进入时残留
      forgotPasswordForm.contact = "";
      forgotPasswordForm.verificationCode = "";
      forgotPasswordForm.newPassword = "";
      forgotPasswordForm.confirmNewPassword = "";
    } else {
      message.error(response.message || "密码重置失败，请检查验证码和新密码。");
    }
  } catch (error) {
    console.error("重置密码请求出错:", error);
    message.error("重置密码请求出错，请稍后再试。");
  } finally {
    loading.resettingPassword = false;
  }
};

// 倒计时函数
const startCountdown = (seconds) => {
  countdown.value = seconds;
  if (countdownTimer) {
    clearInterval(countdownTimer);
  }
  countdownTimer = setInterval(() => {
    if (countdown.value > 0) {
      countdown.value--;
    } else {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }, 1000);
};

// --- 表单验证规则 ---
const validateConfirmPassword = async (_rule, value) => {
  if (value === "") {
    return Promise.reject("请再次输入密码!");
  }
  if (value !== registerForm.password) {
    return Promise.reject("两次输入的密码不一致!");
  }
  return Promise.resolve();
};

const isEmail = (contact) => {
  return contact && contact.includes("@");
};
</script>

<style scoped>
.login-page {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  padding: 2rem;
  overflow: hidden;
  background:
    radial-gradient(1100px 700px at 85% -10%, rgba(56, 189, 248, 0.14), transparent 60%),
    radial-gradient(900px 700px at 0% 20%, rgba(217, 70, 239, 0.14), transparent 55%),
    linear-gradient(160deg, #0a0613 0%, #170b2b 45%, #09040f 100%);
}

/* 背景层 */
.login-bg-aurora {
  position: absolute;
  inset: -20%;
  background:
    radial-gradient(40% 35% at 20% 30%, rgba(56, 189, 248, 0.22), transparent 70%),
    radial-gradient(35% 30% at 80% 25%, rgba(217, 70, 239, 0.2), transparent 70%);
  filter: blur(40px);
  animation: lAurora 16s ease-in-out infinite alternate;
  pointer-events: none;
}
@keyframes lAurora {
  to { transform: translate3d(-3%, 4%, 0) scale(1.08); }
}
.login-bg-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(120, 180, 255, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(120, 180, 255, 0.05) 1px, transparent 1px);
  background-size: 46px 46px;
  mask-image: radial-gradient(circle at 50% 40%, #000, transparent 75%);
  -webkit-mask-image: radial-gradient(circle at 50% 40%, #000, transparent 75%);
  pointer-events: none;
}
.login-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
  pointer-events: none;
  opacity: 0.6;
}
.orb-a {
  width: 460px; height: 460px; top: -140px; left: -120px;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.55), transparent 70%);
  animation: lFloat 18s ease-in-out infinite alternate;
}
.orb-b {
  width: 520px; height: 520px; bottom: -180px; right: -140px;
  background: radial-gradient(circle, rgba(217, 70, 239, 0.5), transparent 70%);
  animation: lFloat 22s ease-in-out infinite alternate-reverse;
}
@keyframes lFloat { to { transform: translate(40px, 40px); } }

/* 主体：左右分栏 */
.login-shell {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: stretch;
  gap: 0;
  width: 920px;
  max-width: 100%;
  border-radius: 24px;
  overflow: hidden;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(120, 180, 255, 0.16);
  backdrop-filter: blur(10px);
  animation: lRise 0.7s ease-out both;
}
@keyframes lRise {
  from { opacity: 0; transform: translateY(26px); }
  to { opacity: 1; transform: translateY(0); }
}

/* 左侧品牌区 */
.login-brand {
  flex: 1.1;
  padding: 3rem 2.6rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: #e7eefc;
  background:
    radial-gradient(60% 50% at 30% 20%, rgba(99, 102, 241, 0.3), transparent 70%),
    linear-gradient(160deg, rgba(20, 12, 40, 0.6), rgba(10, 8, 22, 0.55));
}
.brand-top {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  margin-bottom: 2.2rem;
}
.brand-logo {
  width: 40px; height: 40px;
  border-radius: 11px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow: 0 0 16px rgba(56, 189, 248, 0.25);
}
.brand-name {
  font-size: 1.3rem;
  font-weight: 800;
  letter-spacing: 1px;
  background: linear-gradient(90deg, #7dd3fc, #f0abfc);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.brand-title {
  font-size: 2.5rem;
  font-weight: 900;
  line-height: 1.15;
  margin: 0 0 1.1rem;
  color: #fff;
}
.brand-grad {
  background: linear-gradient(90deg, #38bdf8, #818cf8, #d946ef);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.brand-desc {
  color: #aab8d8;
  line-height: 1.8;
  font-size: 0.95rem;
  margin-bottom: 1.8rem;
}
.brand-points {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}
.brand-points li {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  font-size: 0.92rem;
  color: #c8d4ee;
}
.brand-points .dot {
  width: 9px; height: 9px;
  border-radius: 50%;
  background: linear-gradient(135deg, #38bdf8, #d946ef);
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.6);
  flex-shrink: 0;
}

/* 右侧登录卡片 */
.login-card {
  flex: 1;
  min-width: 380px;
  max-width: 440px;
  margin: 0;
  border-radius: 0 !important;
  background: rgba(255, 255, 255, 0.97);
  box-shadow: none;
  padding: 1.4rem 1.4rem 1.8rem;
}
.login-card :deep(.ant-card-body) {
  padding: 1.4rem 1.6rem;
}
.login-card-head {
  text-align: center;
  margin-bottom: 0.4rem;
}
.login-card-head h2 {
  margin: 0 0 0.3rem;
  font-size: 1.5rem;
  font-weight: 800;
  color: #1f2440;
}
.login-card-head p {
  margin: 0;
  color: #8a90a8;
  font-size: 0.9rem;
}

.login-form,
.register-form,
.forgot-password-form {
  padding: 14px 0 4px;
}

.form-actions {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
}

/* 响应式：窄屏隐藏左侧品牌区 */
@media (max-width: 760px) {
  .login-brand { display: none; }
  .login-shell { width: 100%; max-width: 440px; }
  .login-card {
    min-width: 0;
    width: 100%;
    max-width: 100%;
    border-radius: 24px !important;
  }
}
</style>