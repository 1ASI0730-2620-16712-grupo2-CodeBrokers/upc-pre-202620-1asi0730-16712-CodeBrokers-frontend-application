<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import Button from "primevue/button";
import {
  MEASUREMENT_TYPES,
  readMonitoringRules,
  createMonitoringRule,
} from "../../infrastructure/measurement-api.js";

const route = useRoute(),
  { t } = useI18n(),
  patientId = computed(() => route.params.id),
  rules = ref([]),
  loadError = ref(false),
  code = ref("HEART_RATE"),
  min = ref(""),
  max = ref(""),
  severity = ref("MEDIUM"),
  error = ref(""),
  saved = ref(false),
  saving = ref(false);

/** Loads the rules already configured for the patient. */
async function load() {
  loadError.value = false;
  try {
    rules.value = await readMonitoringRules(patientId.value);
  } catch {
    loadError.value = true;
  }
}

/**
 * Validates that at least one threshold is given and that min is lower than max.
 *
 * @returns {string} Translation key of the error, or an empty string.
 */
function validate() {
  const lo = String(min.value).trim(),
    hi = String(max.value).trim();
  if (lo === "" && hi === "") return "rThresholdRequired";
  if ((lo !== "" && Number.isNaN(Number(lo))) || (hi !== "" && Number.isNaN(Number(hi)))) return "rThresholdNumber";
  if (lo !== "" && hi !== "" && Number(lo) >= Number(hi)) return "rThresholdOrder";
  return "";
}

/** Creates the rule and refreshes the list. */
async function submit() {
  saved.value = false;
  error.value = validate();
  if (error.value) return;
  saving.value = true;
  try {
    await createMonitoringRule({
      olderAdultId: patientId.value,
      recordTypeCode: code.value,
      minThreshold: String(min.value).trim() === "" ? null : Number(min.value),
      maxThreshold: String(max.value).trim() === "" ? null : Number(max.value),
      severity: severity.value,
    });
    saved.value = true;
    min.value = "";
    max.value = "";
    await load();
  } catch (e) {
    error.value = e.response?.status === 409 ? "rDuplicate" : e.response?.status === 400 ? "rThresholdOrder" : "mSaveError";
  } finally {
    saving.value = false;
  }
}
onMounted(load);
</script>
<template>
  <RouterLink :to="'/professional/patients/' + patientId" class="text-link back-link"
    >← {{ t("backPatient") }}</RouterLink
  >
  <div class="page-heading">
    <div>
      <h1>{{ t("rTitle") }}</h1>
      <p class="muted">{{ t("rCopy") }}</p>
    </div>
  </div>
  <form class="panel filters" novalidate @submit.prevent="submit">
    <label
      >{{ t("mType") }}
      <select v-model="code">
        <option v-for="m in MEASUREMENT_TYPES" :key="m.code" :value="m.code">
          {{ t("types." + m.key) }} ({{ m.unit }})
        </option>
      </select></label
    >
    <label>{{ t("rMin") }}<input v-model="min" type="number" step="any" /></label>
    <label>{{ t("rMax") }}<input v-model="max" type="number" step="any" /></label>
    <label
      >{{ t("rSeverity") }}
      <select v-model="severity">
        <option value="HIGH">{{ t("rHigh") }}</option>
        <option value="MEDIUM">{{ t("rMedium") }}</option>
        <option value="LOW">{{ t("rLow") }}</option>
      </select></label
    >
    <Button :label="t('rSave')" type="submit" :loading="saving" />
    <p v-if="error" class="field-error" role="alert">{{ t(error) }}</p>
    <p v-if="saved" class="saved-message" role="status">{{ t("rSaved") }}</p>
  </form>
  <section class="panel">
    <h2>{{ t("rList") }}</h2>
    <p v-if="loadError" class="field-error" role="alert">{{ t("mSaveError") }}</p>
    <p v-else-if="!rules.length" class="muted">{{ t("rEmpty") }}</p>
    <ul v-else class="rule-list">
      <li v-for="r in rules" :key="r.id">
        <strong>{{ t("types." + (MEASUREMENT_TYPES.find((m) => m.code === r.recordTypeCode)?.key ?? "note")) }}</strong>
        · {{ r.minThreshold ?? "—" }} – {{ r.maxThreshold ?? "—" }} ·
        {{ t("r" + r.severity.charAt(0) + r.severity.slice(1).toLowerCase()) }}
        <span v-if="!r.isActive" class="muted">({{ t("rInactive") }})</span>
      </li>
    </ul>
  </section>
</template>
<style scoped>
.rule-list {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 0.5rem;
}
</style>
