import { createApp } from 'vue';
import App from './App.vue';
import Antd from 'ant-design-vue';
import router from './router';
import pinia from './stores';
import 'ant-design-vue/dist/reset.css';
import './theme.css';

import Particles from "@tsparticles/vue3"; 
import { loadSlim } from "@tsparticles/slim"; 

const app = createApp(App);

app.use(Antd)
   .use(pinia)
   .use(router)
   .use(Particles, { 
        init: async (engine: any) => {
            await loadSlim(engine); 
        },
    })
   .mount('#app');