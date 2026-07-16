<template>
    <div class="opening-animation-container" @mousemove="updateCursorPosition">
        <div class="background-layers">
            <div class="color-layer blue"></div>
            <div class="color-layer red"></div>
            <div class="color-layer purple"></div>
        </div>

        <vue-particles id="tsparticles" :options="particlesOptions" />

        <div class="page-title-container">
            <h1 class="main-page-title">
                <span v-for="(char, index) in mainTitleChars" :key="'main-' + index" class="title-char">{{ char }}</span>
            </h1>
            <p class="sub-page-title">
                <span v-for="(char, index) in subTitleChars" :key="'sub-' + index" class="title-char">{{ char }}</span>
            </p>
        </div>
        <div v-if="showCustomCursor" class="custom-cursor" :style="cursorStyle"></div>

        <div class="content-wrapper">
            <div class="buttons-container">
                <div v-for="(btn, index) in buttons" :key="index"
                     class="button-wrapper"
                     @mouseenter="handleButtonHover(btn, true, index)"
                     @mouseleave="handleButtonHover(btn, false, index)"
                     @click="navigateTo(btn.path)"  :ref="el => { if (el) buttonRefs.set(index, el); }">
                    <div :class="['glass-button', { active: btn.hovered }]">
                        <span class="button-text">{{ btn.label }}</span>
                    </div>
                    <p class="description-text" :class="{ visible: btn.hovered }">
                        <span v-for="(char, charIndex) in btn.descriptionChars" :key="charIndex"
                              class="description-char">
                            {{ char }}
                        </span>
                    </p>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted, computed, nextTick } from 'vue';
import { gsap } from 'gsap';
import { useRouter } from 'vue-router';

const router = useRouter();
const BASE_URL = import.meta.env.BASE_URL;

const navigateTo = (path: string) => {
    router.push(`${BASE_URL}${path}`);
};

// --- 光标相关 ---
const showCustomCursor = ref(true);
const cursorX = ref(0);
const cursorY = ref(0);

const updateCursorPosition = (event: MouseEvent) => {
    cursorX.value = event.clientX;
    cursorY.value = event.clientY;
};

const cursorStyle = computed(() => ({
    left: `${cursorX.value}px`,
    top: `${cursorY.value}px`,
}));

// --- 按钮及说明文字相关 ---
interface ButtonItem {
    label: string;
    description: string;
    hovered: boolean;
    descriptionChars?: string[];
    path: string;
}

const buttons = reactive<ButtonItem[]>([
    { label: 'AI对话', description: '直接与您的定制AI进行交流。不再是泛泛而谈的通用模型，在这里，与由您构建、由您掌握的智慧实体对话，为您提供更符合个性化需求的精准回答，为您缔造更“懂您所问”的智 慧助手。', hovered: false, path: 'chat' },
    { label: '知识库', description: '一段知识库的介绍文字，一段知识库的介绍文字，一段知识库的介绍文字，一段知识库的介绍文字，一段知识库的介绍文字，一段知识库的介绍文字，一段知识库的介绍文字，一段知识库的介绍文字', hovered: false, path: 'knowledge' },
    { label: '应 用', description: '一段应 用的介绍文字，一段应 用的介绍文字，一段应 用的介绍文字，一段应 用的介绍文字，一段应 用的介绍文字，一段应 用的介绍文字，一段应 用的介绍文字，一段应 用的介绍文字', hovered: false, path: 'project' },
    { label: '模 型', description: '一段模 型的介绍文字，一段模 型的介绍文字，一段模 型的介绍文字，一段模 型的介绍文字，一段模 型的介绍文字，一段模 型的介绍文字，一段模 型的介绍文字，一段模 型的介绍文字', hovered: false, path: 'model' },
]);

buttons.forEach(btn => {
    btn.descriptionChars = btn.description.split('');
});

const buttonRefs = reactive(new Map<number, HTMLElement>());

const handleButtonHover = (button: ButtonItem, isHovering: boolean, index: number) => {
    button.hovered = isHovering;
    const targetWrapper = buttonRefs.get(index);

    if (!targetWrapper) return;

    const descriptionCharsElements = targetWrapper.querySelectorAll('.description-char');

    if (isHovering) {
        nextTick(() => {
            gsap.fromTo(
                descriptionCharsElements,
                { opacity: 0, x: -20, scale: 0.8, filter: 'blur(2px)' },
                {
                    opacity: 1, x: 0, scale: 1, filter: 'blur(0px)',
                    stagger: 0.03,
                    duration: 0.2,
                    ease: "power2.out"
                }
            );
        });
    } else {
        gsap.to(
            descriptionCharsElements,
            { opacity: 0, x: 20, scale: 0.8, filter: 'blur(2px)', stagger: 0.01, duration: 0.3, ease: "power2.in" }
        );
    }
};

// --- tsparticles 配置 ---
const particlesOptions = {
    background: {
        color: {
            value: "transparent",
        },
    },
    fpsLimit: 120,
    interactivity: {
        events: {
            onClick: {
                enable: true,
                mode: "push",
            },
            onHover: {
                enable: true,
                mode: "repulse",
            },
        },
        modes: {
            push: {
                quantity: 4,
            },
            repulse: {
                distance: 100,
                duration: 0.4,
            },
        },
    },
    particles: {
        color: {
            value: "#ffffff",
            animation: {
                enable: true,
                speed: 10,
                sync: false,
                h: {
                    count: 0,
                    enable: true,
                    offset: 0,
                    speed: 5,
                    sync: false
                },
                s: {
                    count: 0,
                    enable: false,
                    offset: 0,
                    speed: 0,
                    sync: false
                },
                l: {
                    count: 0,
                    enable: false,
                    offset: 0,
                    speed: 0,
                    sync: false
                }
            }
        },
        links: {
            color: "#ffffff",
            distance: 150,
            enable: true,
            opacity: 0.5,
            width: 1,
        },
        move: {
            direction: "right",
            enable: true,
            outModes: {
                default: "out",
            },
            random: false,
            speed: 1,
            straight: false,
        },
        number: {
            density: {
                enable: true,
                area: 800,
            },
            value: 80,
        },
        opacity: {
            value: 0.5,
        },
        shape: {
            type: "circle",
        },
        size: {
            value: { min: 1, max: 5 },
        },
    },
    detectRetina: true,
};

// 新增：标题和副标题文本
const mainTitleText = '自研AI平台';
const subTitleText = '专注于智能应用与创新服务，构建前沿技术生态，赋能未来数字世界，提供卓越用户体验。';

// 将标题和副标题拆分为字符数组，用于动画
const mainTitleChars = ref(mainTitleText.split(''));
const subTitleChars = ref(subTitleText.split(''));

// --- 生命周期钩子 ---
onMounted(() => {
    gsap.to('.color-layer.blue', { x: '10%', y: '5%', rotation: 360, duration: 20, repeat: -1, ease: 'none', yoyo: true });
    gsap.to('.color-layer.red', { x: '-8%', y: '12%', rotation: -360, duration: 25, repeat: -1, ease: 'none', yoyo: true });
    gsap.to('.color-layer.purple', { x: '15%', y: '-7%', rotation: 360, duration: 30, repeat: -1, ease: 'none', yoyo: true });

    // 恢复：标题和副标题的出场动画
    nextTick(() => {
        gsap.from('.main-page-title .title-char', {
            opacity: 0,
            x: -50, // 恢复初始位置偏移
            filter: 'blur(8px)', // 恢复初始模糊
            stagger: 0.05,
            duration: 1,
            ease: 'power3.out',
            delay: 0.5
        });
        gsap.from('.sub-page-title .title-char', {
            opacity: 0,
            x: -50, // 恢复初始位置偏移
            filter: 'blur(8px)', // 恢复初始模糊
            stagger: 0.03,
            duration: 0.8,
            ease: 'power3.out',
            delay: 1
        });
    });

    document.body.style.cursor = 'none';
});

onUnmounted(() => {
    document.body.style.cursor = 'default';
});
</script>

<style lang="scss" scoped>
/* 整个开屏动画容器 */
.opening-animation-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background-color: rgb(39, 39, 41);
    overflow: hidden;
    display: flex;
    justify-content: center;
    align-items: center;
    cursor: none;
}

/* 背景颜色叠加层 */
.background-layers {
    position: absolute;
    width: 120%;
    height: 120%;
    filter: blur(50px);
    opacity: 0.8;
}

.color-layer {
    position: absolute;
    width: 60%;
    height: 60%;
    border-radius: 50%;
    mix-blend-mode: screen;
}
.color-layer.blue { background-color: rgba(0, 100, 255, 0.6); top: 10%; left: 10%; }
.color-layer.red { background-color: rgba(255, 0, 13, 0.6); bottom: 10%; right: 10%; }
.color-layer.purple { background-color: rgba(156, 16, 140, 0.603); top: 20%; right: 20%; }

/* 自定义光标 */
.custom-cursor {
    position: fixed;
    width: 20px;
    height: 20px;
    background-color: rgba(255, 255, 255, 0.8);
    border-radius: 50%;
    pointer-events: none;
    box-shadow: 0 0 15px 5px rgba(255, 255, 255, 0.7);
    transition: transform 0.05s linear;
    z-index: 9999;
    transform: translate(-50%, -50%);
}

/* 内容区域 */
.content-wrapper {
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: center;
}

.buttons-container {
    display: flex;
    gap: 30px;
    margin-top: 155px;
    margin-bottom: 50px;
}

.button-wrapper {
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
    cursor: none;
}

/* 玻璃珠按钮 */
.glass-button {
    background: transparent;
    border: 2px solid rgba(255, 255, 255, 0.2);
    backdrop-filter: blur(5px);
    -webkit-backdrop-filter: blur(5px);
    color: transparent;
    padding: 15px 30px;
    border-radius: 50px;
    font-size: 1.5em;
    font-weight: bold;
    transition: all 0.5s ease-out;
    position: relative;
    overflow: hidden;
    box-shadow: 0 0 0px rgba(0, 0, 0, 0);
    text-shadow: 0 0 0px rgba(255, 255, 255, 0);
}

.glass-button.active {
    background: rgba(255, 255, 255, 0.1);
    box-shadow: 0 0 20px rgba(0, 0, 0, 0.3), inset 0 0 10px rgba(255, 255, 255, 0.5);
    color: #fff;
    transform: translateY(-5px) scale(1.05);
    text-shadow: 0 0 10px rgba(255, 255, 255, 0.8);
    border-color: rgba(255, 255, 255, 0.5);
}

.glass-button .button-text {
    opacity: 0.6;
    color: #ddd;
    transition: opacity 0.5s ease-out;
}
.glass-button.active .button-text {
    opacity: 1;
}

/* 说明文字 */
.description-text {
    color: #edebf1;
    font-size: 1em;
    text-align: center;
    margin-top: 15px;
    max-width: 250px;
    line-height: 1.5;
    opacity: 0;
    transition: opacity 0.5s ease-out;
    transition-delay: 0.5s;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
}

.description-text.visible {
    opacity: 1;
    transition-delay: 0s;
}

.description-char {
    display: inline-block;
    opacity: 0;
    filter: blur(2px);
    transition: filter 0.3s ease-out;
}
.description-text.visible .description-char {
    filter: blur(0px);
}

/* 隐藏默认光标 */
body {
    cursor: none;
}

/* 新增：页面左上角标题容器 */
.page-title-container {
    position: absolute;
    top: 199px;
    left: 368px;
    z-index: 9999; /* 您设置的 z-index */
    pointer-events: none;
    text-align: left;
    white-space: nowrap;
}

/* 标题和副标题公共样式 - 白色发光字体 */
.main-page-title{
    font-family: '黑体', 'Heiti SC', 'Microsoft YaHei', sans-serif;
    color: rgb(225, 222, 240);
    font-weight: bold;
    margin: 0;
    text-shadow:
        0 0 2px rgba(237, 238, 245, 0.8),
        0 0 8px rgba(255, 255, 255, 0.6);
}

.sub-page-title {
    font-family: '黑体', 'Heiti SC', 'Microsoft YaHei', sans-serif;
    color: rgb(240, 238, 248);
    font-weight: bold;
    margin: 0;
    padding: 10px;
    text-shadow:
        0 0 5px rgba(237, 238, 245, 0.8),
}

/* 主标题样式 */
.main-page-title {
    font-size: 4.8em;
    letter-spacing: 2px;
}

/* 副标题样式 */
.sub-page-title {
    font-size: 1.5em;
    margin-top: 10px;
    letter-spacing: 1px;
}

/* 动画字符的初始状态 */
.title-char {
    display: inline-block;
    transform: translateX(-50px); /* 恢复初始位置偏移 */
}

/* tsparticles 样式 */
#tsparticles {
    position: absolute; /* 确保它能形成独立的层叠上下文并使用 z-index */
    top: 0;             /* 确保它从容器的左上角开始定位 */
    left: 0;            /* 确保它从容器的左上角开始定位 */
    width: 100%;        /* 确保它覆盖整个容器 */
    height: 100%;       /* 确保它覆盖整个容器 */
    z-index: 5;         /* 设置一个比标题 (z-index: 9999) 更小的值，确保它在标题后面 */
}
</style>