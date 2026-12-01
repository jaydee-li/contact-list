import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import TagsView from '../views/TagsView.vue'
import ContactFormView from '../views/ContactFormView.vue'
import ImportExportView from '../views/ImportExportView.vue'
import SettingsView from '../views/SettingsView.vue'

/** @type {import('vue-router').RouteRecordRaw[]} */
export const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
  },
  {
    path: '/tags',
    name: 'tags',
    component: TagsView,
  },
  {
    path: '/add',
    name: 'add',
    component: ContactFormView,
  },
  {
    path: '/contacts/:id/edit',
    name: 'edit-contact',
    component: ContactFormView,
    props: true,
  },
  {
    path: '/transfer',
    name: 'transfer',
    component: ImportExportView,
  },
  {
    path: '/settings',
    name: 'settings',
    component: SettingsView,
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: { name: 'home' },
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

export default router
