<script setup>
import { ref, computed, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import Button from "primevue/button";
import { useWorkspace } from "../../../shared/application/workspace.store.js";
import { filterHistory } from "../../domain/history.js";
import { readHealthRecords } from "../../infrastructure/health-record-api.js";
import StatePanel from "../../../shared/presentation/components/state-panel.vue";
import { useFormat } from "../../../shared/presentation/format.js";
const route = useRoute(),
  { t } = useI18n(),
  { date } = useFormat(),
  store = useWorkspace(),
  from = ref(""),
  to = ref(""),
  type = ref("ALL"),
  applied = ref({}),
  validation = ref(""),
  apiRecords = ref(null);
const patient = computed(() =>
  store.patients.find((p) => p.id === route.params.id),
);
const filtered = computed(() =>
  filterHistory(
    apiRecords.value ??
      store.records.filter((r) => r.patientId === route.params.id),
    applied.value,
  ),
);

/**
 * Applies the selected history filters.
 */
function apply() {
  try {
    filterHistory([], { from: from.value, to: to.value, type: type.value });
    applied.value = { from: from.value, to: to.value, type: type.value };
    validation.value = "";
  } catch {
    validation.value = "dateError";
  }
}

/**
 * Loads the patient records from the backend; keeps the mock records when none are returned.
 */
async function loadApiRecords() {
  try {
    const records = await readHealthRecords(route.params.id);
    apiRecords.value = records?.length ? records : null;
  } catch {
    apiRecords.value = null;
  }
}

/**
 * Restores the history filters to their initial values.
 */
function clear() {
  from.value = "";
  to.value = "";
  type.value = "ALL";
  applied.value = {};
  validation.value = "";
}
watch(
  () => route.params.id,
  () => {
    clear();
    store.load("professional");
    loadApiRecords();
  },
  { immediate: true },
);
</script>
<template>
  <RouterLink
    :to="{
      path: '/professional/patients/' + route.params.id,
      query: route.query,
    }"
    class="text-link back-link"
    >← {{ t("backPatient") }}</RouterLink
  >
  <div class="page-heading">
    <div>
      <p class="eyebrow">{{ patient?.fullName || t("patientDetail") }}</p>
      <h1>{{ t("healthHistory") }}</h1>
      <p class="muted">{{ t("historyCopy") }}</p>
    </div>
    <Button
      :label="t('refresh')"
      icon="pi pi-refresh"
      outlined
      @click="
        store.load();
        loadApiRecords();
      "
      :disabled="store.loading"
    />
  </div>
  <p class="form-links">
    <RouterLink
      :to="'/professional/patients/' + route.params.id + '/measurements/new'"
      class="text-link"
      >{{ t("mRegisterBtn") }}</RouterLink
    >
    ·
    <RouterLink
      :to="'/professional/patients/' + route.params.id + '/rules'"
      class="text-link"
      >{{ t("rRulesBtn") }}</RouterLink
    >
  </p>
  <form class="panel filters" @submit.prevent="apply">
    <label
      >{{ t("fromDate")
      }}<input
        type="date"
        v-model="from"
        :aria-invalid="!!validation"
        :aria-describedby="validation ? 'date-error' : undefined" /></label
    ><label
      >{{ t("toDate")
      }}<input
        type="date"
        v-model="to"
        :aria-invalid="!!validation"
        :aria-describedby="validation ? 'date-error' : undefined" /></label
    ><label
      >{{ t("recordType")
      }}<select v-model="type">
        <option value="ALL">{{ t("allTypes") }}</option>
        <option
          v-for="k in [
            'heartRate',
            'oxygen',
            'bloodPressure',
            'glucose',
            'bodyTemperature',
            'weight',
            'fallDetected',
            'medicationIntake',
            'note',
          ]"
          :value="k"
        >
          {{ t("types." + k) }}
        </option>
      </select></label
    ><Button :label="t('applyFilters')" type="submit" /><Button
      :label="t('resetFilters')"
      severity="secondary"
      outlined
      type="button"
      @click="clear"
    />
    <p v-if="validation" id="date-error" class="field-error" role="alert">
      {{ t(validation) }}
    </p>
  </form>
  <StatePanel
    :loading="store.loading"
    :error="store.error"
    :stale="store.stale"
    @retry="store.load()"
  /><template v-if="!store.loading && (!store.error || store.stale)"
    ><p v-if="store.stale" class="stale-banner">{{ t("stale") }}</p>
    <section v-if="!patient" class="panel state">
      <h2>{{ t("unavailablePatient") }}</h2>
      <p>{{ t("unavailablePatientCopy") }}</p>
    </section>
    <template v-else
      ><p class="result-count" aria-live="polite">
        {{ filtered.length }} {{ t("results") }} · UTC−05:00
      </p>
      <StatePanel :empty="!filtered.length" />
      <ol class="records">
        <li v-for="record in filtered" :key="record.id" class="panel record">
          <div>
            <span class="eyebrow">{{ record.id }}</span>
            <h2>{{ t("types." + record.type) }}</h2>
            <p v-if="record.note || record.noteText" class="muted">
              {{ record.noteText ?? t("notes." + record.note) }}
            </p>
            <span class="small muted"
              >{{ t("origin") }}: {{ t("origins." + record.origin) }}</span
            >
          </div>
          <div class="record-value">
            <strong v-if="record.value !== null"
              >{{ record.value }} <small>{{ record.unit }}</small></strong
            ><time>{{ date(record.recordedAt) }}</time>
          </div>
        </li>
      </ol></template
    ></template
  >
</template>
