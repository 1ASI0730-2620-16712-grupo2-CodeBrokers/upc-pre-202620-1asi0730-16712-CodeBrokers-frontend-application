<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import Button from "primevue/button";
import { readOlderAdults } from "../../infrastructure/older-adult-api.js";
import {
  readLatestHealthRecords,
  readOpenAlerts,
} from "../../../preventive-monitoring/infrastructure/latest-health-record-api.js";
import { useFormat } from "../../../shared/presentation/format.js";

/** Measurements shown in the table, with their i18n key and unit. */
const MEASURES = [
  { code: "HEART_RATE", key: "heartRate", unit: "bpm" },
  { code: "OXYGEN_SATURATION", key: "oxygen", unit: "%" },
  { code: "GLUCOSE", key: "glucose", unit: "mg/dL" },
  { code: "BLOOD_PRESSURE", key: "bloodPressure", unit: "mmHg" },
  { code: "BLOOD_PRESSURE_DIASTOLIC", key: "bloodPressureDiastolic", unit: "mmHg" },
];
const SEVERITY_RANK = { HIGH: 3, MEDIUM: 2, LOW: 1 };

const { t } = useI18n(),
  { date } = useFormat(),
  rows = ref([]),
  loading = ref(false),
  error = ref(""),
  onlyWithAlerts = ref(false);

const visible = computed(() =>
  onlyWithAlerts.value ? rows.value.filter((r) => r.openAlerts.length) : rows.value,
);

/** Highest severity among the open alerts of a patient. */
const topSeverity = (alerts) =>
  alerts.map((a) => a.severity).sort((a, b) => (SEVERITY_RANK[b] ?? 0) - (SEVERITY_RANK[a] ?? 0))[0] ?? null;

/** Loads the patients, their latest measurements and their open alerts. */
async function load() {
  loading.value = true;
  error.value = "";
  try {
    const [patients, alerts] = await Promise.all([readOlderAdults(), readOpenAlerts()]);
    rows.value = await Promise.all(
      patients.map(async (p) => {
        const latest = await readLatestHealthRecords(p.id).catch(() => null);
        const byCode = Object.fromEntries((latest ?? []).map((r) => [r.recordTypeCode, r]));
        const lastAt = (latest ?? []).map((r) => r.recordedAt).sort().at(-1) ?? null;
        const openAlerts = alerts.filter((a) => a.olderAdultId === p.id);
        return {
          id: p.id,
          name: p.firstName + " " + p.lastName,
          age: p.age,
          monitoring: p.isMonitoringActive,
          latestAvailable: latest !== null,
          byCode,
          lastAt,
          openAlerts,
          severity: topSeverity(openAlerts),
        };
      }),
    );
    // Patients with the most severe open alerts first.
    rows.value.sort((a, b) => (SEVERITY_RANK[b.severity] ?? 0) - (SEVERITY_RANK[a.severity] ?? 0));
  } catch {
    error.value = "psLoadError";
  } finally {
    loading.value = false;
  }
}
onMounted(load);
</script>
<template>
  <div class="page-heading">
    <div>
      <h1>{{ t("psTitle") }}</h1>
      <p class="muted">{{ t("psCopy") }}</p>
    </div>
    <Button :label="t('refresh')" icon="pi pi-refresh" outlined :loading="loading" @click="load" />
  </div>
  <form class="panel filters" @submit.prevent>
    <label class="check-label"><input v-model="onlyWithAlerts" type="checkbox" /> {{ t("psOnlyAlerts") }}</label>
  </form>
  <p v-if="error" class="field-error" role="alert">{{ t(error) }}</p>
  <p v-else-if="loading" class="muted">{{ t("psLoading") }}</p>
  <p v-else-if="!visible.length" class="panel state muted">{{ t("psEmpty") }}</p>
  <div v-else class="panel status-table-wrap">
    <table class="status-table">
      <caption class="sr-only">{{ t("psTitle") }}</caption>
      <thead>
        <tr>
          <th scope="col">{{ t("psPatient") }}</th>
          <th v-for="m in MEASURES" :key="m.code" scope="col">{{ t("types." + m.key) }}</th>
          <th scope="col">{{ t("psLastRecord") }}</th>
          <th scope="col">{{ t("psOpenAlerts") }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in visible" :key="r.id">
          <th scope="row">
            <RouterLink :to="'/professional/patients/' + r.id" class="text-link">{{ r.name }}</RouterLink>
            <span class="small muted"> · {{ r.age }} {{ t("years") }}</span>
            <span v-if="!r.monitoring" class="small muted"> · {{ t("psMonitoringOff") }}</span>
          </th>
          <td v-for="m in MEASURES" :key="m.code">
            <template v-if="r.byCode[m.code]">{{ r.byCode[m.code].measurementValue }} {{ m.unit }}</template>
            <span v-else class="muted">—</span>
          </td>
          <td>
            <template v-if="r.lastAt">{{ date(r.lastAt) }}</template>
            <span v-else class="muted">{{ r.latestAvailable ? t("psNoRecords") : "—" }}</span>
          </td>
          <td>
            <span v-if="r.openAlerts.length" :class="'ps-' + (r.severity ?? '').toLowerCase()">
              {{ r.openAlerts.length }} · {{ t("psSeverity." + r.severity) }}
            </span>
            <span v-else class="muted">0</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
<style scoped>
.status-table-wrap {
  overflow-x: auto;
}
.status-table {
  width: 100%;
  border-collapse: collapse;
}
.status-table th,
.status-table td {
  text-align: left;
  padding: 0.5rem;
  border-bottom: 1px solid var(--border, #e5e7eb);
  white-space: nowrap;
}
.ps-high {
  font-weight: 700;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
