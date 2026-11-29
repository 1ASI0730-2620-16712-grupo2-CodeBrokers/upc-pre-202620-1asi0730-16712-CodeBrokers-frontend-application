<script setup>
import Brand from "./brand.vue";
import LanguagePicker from "./language-picker.vue";
import SessionMenu from "../../../iam/presentation/components/session-menu.vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import Button from "primevue/button";
import { useSession } from "../../../iam/application/session.store.js";
import { readNotifications } from "../../../notification/infrastructure/notification-api.js";
const { t } = useI18n(),
    route = useRoute(),
    session = useSession(),
    menu = ref(false),
    unread = ref(0);
const hasNotifications = computed(() => route.meta.role === "professional" || route.meta.role === "family");
const badge = computed(() => (unread.value > 9 ? "9+" : String(unread.value)));
let timer;

/** Key where the newest notification already seen by the user is remembered (per browser). */
const seenKey = () => "vitalink.notifications.seen." + session.user?.id;

/**
 * Counts the notifications that arrived after the user last opened the notifications screen.
 * While that screen is open, everything is considered seen.
 */
async function refreshUnread() {
  const id = session.user?.id;
  if (!id || !hasNotifications.value) return (unread.value = 0);
  try {
    const items = await readNotifications(id);
    const newest = items[0]?.createdAt;
    if (route.path.endsWith("/notifications")) {
      if (newest) localStorage.setItem(seenKey(), newest);
      return (unread.value = 0);
    }
    const seen = localStorage.getItem(seenKey());
    unread.value = items.filter((n) => !seen || n.createdAt > seen).length;
  } catch {
    // The counter is a convenience: a failed request keeps the last value.
  }
}
watch(
    () => route.path,
    () => {
      menu.value = false;
      refreshUnread();
    },
);
onMounted(() => {
  refreshUnread();
  timer = setInterval(refreshUnread, 30000);
});
onUnmounted(() => clearInterval(timer));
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
        }}<span v-if="unread > 0" class="nav-badge" :aria-label="t('navNotifications') + ': ' + unread">{{ badge }}</span></RouterLink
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
