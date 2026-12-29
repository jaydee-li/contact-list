import { createApp } from 'vue'
import { createPinia } from 'pinia'
import 'driver.js/dist/driver.css'

import App from './App.vue'
import router from './router'
import { useTutorial } from './composables/useTutorial.js'
import './assets/main.css'

const app = createApp(App)

app.use(createPinia())
app.use(router)
// Provide the tutorial engine and driver.js runtime for offline guided tours.
app.provide('ocmTutorial', useTutorial)

app.mount('#app')
