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
    meta: { titleKey: 'views.home.title' },
  },
  {
    path: '/tags',
    name: 'tags',
    component: TagsView,
    meta: { titleKey: 'views.tags.title' },
  },
  {
    path: '/add',
    name: 'add',
    component: ContactFormView,
    meta: { titleKey: 'views.add.title' },
  },
  {
    path: '/contacts/:id/edit',
    name: 'edit-contact',
    component: ContactFormView,
    props: true,
    meta: { titleKey: 'views.add.editTitle' },
  },
  {
    path: '/transfer',
    name: 'transfer',
    component: ImportExportView,
    meta: { titleKey: 'views.transfer.title' },
  },
  {
    path: '/settings',
    name: 'settings',
    component: SettingsView,
    meta: { titleKey: 'views.settings.title' },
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
