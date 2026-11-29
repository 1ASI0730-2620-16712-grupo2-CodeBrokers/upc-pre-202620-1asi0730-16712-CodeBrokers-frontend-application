<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import Button from "primevue/button";
import { readNotifications } from "../../infrastructure/notification-api.js";
import { useSession } from "../../../iam/application/session.store.js";
import { useFormat } from "../../../shared/presentation/format.js";

const route = useRoute(),
  session = useSession(),
  { t } = useI18n(),
  { date } = useFormat(),
  items = ref([]),
  loading = ref(false),
  error = ref(""),
  status = ref("ALL");
const filtered = computed(() =>
  status.value === "ALL" ? items.value : items.value.filter((n) => n.status === status.value),
);

/** Loads the notifications of the current user. */
async function load() {
  error.value = "";
  const recipientId = session.user?.id;
  if (!recipientId) return (error.value = "nfNoRecipient");
  loading.value = true;
  try {
    items.value = await readNotifications(recipientId);
  } catch {
    error.value = "nfLoadError";
  } finally {
    loading.value = false;
  }
}

/** Link to the alert of a notification; the protected view decides access (CA-03). */
function alertLink(n) {
  return route.meta.role === "professional" && n.relatedAlertId
    ? { path: "/professional", query: { alert: n.relatedAlertId } }
    : null;
}
onMounted(load);
</script>
<template>
  <div class="page-heading">
    <div>
      <h1>{{ t("nfTitle") }}</h1>
      <p class="muted">{{ t("nfCopy") }}</p>
    </div>
    <Button :label="t('refresh')" icon="pi pi-refresh" outlined :loading="loading" @click="load" />
  </div>
  <form class="panel filters" @submit.prevent>
    <label
      >{{ t("nfStatus") }}
      <select v-model="status">
        <option value="ALL">{{ t("nfAll") }}</option>
        <option v-for="s in ['SENT', 'FAILED', 'PENDING']" :key="s" :value="s">{{ t("nfStatuses." + s) }}</option>
      </select></label
    >
  </form>
  <p v-if="error" class="field-error" role="alert">{{ t(error) }}</p>
  <p v-else-if="!loading && !filtered.length" class="panel state muted">{{ t("nfEmpty") }}</p>
  <ol v-else class="records" aria-live="polite">
    <li v-for="n in filtered" :key="n.id" class="panel record">
      <div>
        <span class="eyebrow">{{ t("nfChannels." + n.channel) }}</span>
        <h2>{{ t("nfAlertNotification") }}</h2>
        <p class="small muted">
          {{ t("nfCreated") }}: {{ date(n.createdAt) }}
          <template v-if="n.sentAt"> · {{ t("nfSent") }}: {{ date(n.sentAt) }}</template>
        </p>
        <p class="small">{{ t("nfAttempts") }}: {{ n.attempts }}</p>
        <p v-if="n.status === 'FAILED' && n.failureReason" class="small status-error">{{ t("nfFailed") }}</p>
      </div>
      <div class="notification-side">
        <strong :class="'nf-' + n.status.toLowerCase()">{{ t("nfStatuses." + n.status) }}</strong>
        <RouterLink v-if="alertLink(n)" :to="alertLink(n)" class="text-link">{{ t("nfViewAlert") }} →</RouterLink>
      </div>
    </li>
  </ol>
</template>
<style scoped>
.notification-side {
  display: grid;
  gap: 0.5rem;
  justify-items: end;
}
</style>
