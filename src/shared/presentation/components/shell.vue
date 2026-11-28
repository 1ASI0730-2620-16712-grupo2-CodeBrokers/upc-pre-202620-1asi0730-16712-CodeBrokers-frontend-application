<script setup>
import Brand from "./brand.vue";
import LanguagePicker from "./language-picker.vue";
import SessionMenu from "../../../iam/presentation/components/session-menu.vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { ref, watch } from "vue";
import Button from "primevue/button";
const { t } = useI18n(),
    route = useRoute(),
    menu = ref(false);
watch(
    () => route.path,
    () => (menu.value = false),
);
</script>
<template>
  <header class="topbar">
    <RouterLink to="/"><Brand /></RouterLink>
    <div class="header-actions">
      <LanguagePicker /><SessionMenu /><Button
        class="mobile-menu"
        icon="pi pi-bars"
        :aria-label="t('toggleMenu')"
        :aria-expanded="menu"
        aria-controls="main-navigation"
        outlined
        severity="secondary"
        @click="menu = !menu"
    />
    </div>
  </header>
  <div class="app-layout">
    <aside class="sidebar" :class="{ expanded: menu }">
      <p class="eyebrow">{{ t("workspace") }}</p>
      <nav id="main-navigation" :aria-label="t('navigation')">
        <RouterLink :to="'/' + route.meta.role"
        ><i class="pi pi-th-large" aria-hidden="true" />{{
            t("overview")
          }}</RouterLink
        ><RouterLink
          v-if="route.meta.role === 'professional'"
          to="/professional/patients"
      ><i class="pi pi-users" aria-hidden="true" />{{
          t("assignedPatients")
        }}</RouterLink
      ><RouterLink
          v-if="route.meta.role === 'professional'"
          to="/professional/status"
      ><i class="pi pi-chart-bar" aria-hidden="true" />{{
          t("navStatus")
        }}</RouterLink
      ><RouterLink
          v-if="route.meta.role === 'professional' || route.meta.role === 'family'"
          :to="'/' + route.meta.role + '/notifications'"
      ><i class="pi pi-bell" aria-hidden="true" />{{
          t("navNotifications")
        }}</RouterLink
      ><RouterLink :to="'/' + route.meta.role + '/preferences'"
      ><i class="pi pi-sliders-h" aria-hidden="true" />{{
          t("preferences")
        }}</RouterLink
      >
      </nav>
    </aside>
    <main id="main" tabindex="-1" class="content">
      <RouterView :key="route.path" />
    </main>
  </div>
  <footer>
    <div class="footer-main">
      <span>{{ t("footer") }}</span
      ><RouterLink class="text-link" to="/terms">{{ t("terms") }}</RouterLink>
    </div>
  </footer>
</template>
