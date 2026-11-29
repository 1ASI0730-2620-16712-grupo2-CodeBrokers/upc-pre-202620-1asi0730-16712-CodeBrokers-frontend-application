<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import Button from "primevue/button";
import Dialog from "primevue/dialog";
import {
  MEASUREMENT_TYPES,
  readMonitoringRules,
  createMonitoringRule,
  deleteMonitoringRule,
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
  errorText = ref(""),
  saved = ref(false),
  saving = ref(false);

const RANK = { HIGH: 3, MEDIUM: 2, LOW: 1 };

/** Rules in force and rules already removed (kept as history). */
const activeRules = computed(() => rules.value.filter((r) => r.isActive));
const inactiveRules = computed(() => rules.value.filter((r) => !r.isActive));

/** Groups rules by measurement (catalog order); inside each group the highest severity comes first. */
const groupByType = (list) =>
  MEASUREMENT_TYPES.map((m) => ({
    code: m.code,
    name: t("types." + m.key),
    rules: list.filter((r) => r.recordTypeCode === m.code).sort((a, b) => RANK[b.severity] - RANK[a.severity]),
  })).filter((g) => g.rules.length);
const activeGroups = computed(() => groupByType(activeRules.value)),
  inactiveGroups = computed(() => groupByType(inactiveRules.value));

/** Rule waiting for the removal to be confirmed in the dialog. */
const toRemove = ref(null),
  confirmOpen = computed({
    get: () => toRemove.value !== null,
    set: (open) => {
      if (!open) toRemove.value = null;
    },
  });

/** Clears the previous result when the form selection changes. */
watch([code, severity], () => {
  saved.value = false;
  error.value = "";
  errorText.value = "";
});

/** Active rules of the measurement selected in the form. */
const sameType = computed(() => rules.value.filter((r) => r.isActive && r.recordTypeCode === code.value));
/** Active rule that already uses the selected severity, if any. */
const existing = computed(() => sameType.value.find((r) => r.severity === severity.value));
const lower = computed(() => sameType.value.filter((r) => RANK[r.severity] < RANK[severity.value]));
const higher = computed(() => sameType.value.filter((r) => RANK[r.severity] > RANK[severity.value]));

/** Range the new rule must cover (the rules of lower severity). A null side means "no limit". */
const covers = computed(() =>
  lower.value.length
    ? {
        min: lower.value.some((r) => r.minThreshold == null) ? null : Math.min(...lower.value.map((r) => r.minThreshold)),
        max: lower.value.some((r) => r.maxThreshold == null) ? null : Math.max(...lower.value.map((r) => r.maxThreshold)),
      }
    : null,
);

/** Range the new rule cannot go beyond (the rules of higher severity). A null side means "no limit". */
const within = computed(() => {
  if (!higher.value.length) return null;
  const mins = higher.value.map((r) => r.minThreshold).filter((v) => v != null),
    maxs = higher.value.map((r) => r.maxThreshold).filter((v) => v != null);
  return { min: mins.length ? Math.max(...mins) : null, max: maxs.length ? Math.min(...maxs) : null };
});

/** Formats a limit for display; "—" means no limit. */
const fmt = (v) => v ?? "—";

/** Describes when a rule raises an alert, e.g. "Alerta si baja de 40 o supera 115". */
function ruleText(r) {
  const parts = [];
  if (r.minThreshold != null) parts.push(t("rBelow", { min: r.minThreshold }));
  if (r.maxThreshold != null) parts.push(t("rAbove", { max: r.maxThreshold }));
  return t("rAlertIf") + " " + parts.join(" " + t("rOr") + " ");
}

/** Translated name of the measurement a rule applies to. */
const typeName = (r) => t("types." + (MEASUREMENT_TYPES.find((m) => m.code === r.recordTypeCode)?.key ?? "note"));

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
  errorText.value = "";
  error.value = existing.value ? "rExists" : validate();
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
    const status = e.response?.status;
    if (status === 409) error.value = "rDuplicate";
    else if (status === 400 && e.response?.data?.title) errorText.value = e.response.data.title;
    else error.value = "mSaveError";
  } finally {
    saving.value = false;
  }
}

/** Removes the rule chosen in the confirmation dialog and refreshes the list. */
async function confirmRemove() {
  const rule = toRemove.value;
  toRemove.value = null;
  if (!rule) return;
  saved.value = false;
  error.value = "";
  errorText.value = "";
  try {
    await deleteMonitoringRule(rule.id);
    await load();
  } catch {
    error.value = "mSaveError";
  }
}

/** On wide screens the measurement blocks stay open; on phones each one folds. */
const mql = window.matchMedia("(min-width: 768px)"),
  wide = ref(mql.matches),
  onWide = (e) => (wide.value = e.matches);
onMounted(() => {
  load();
  mql.addEventListener("change", onWide);
});
onUnmounted(() => mql.removeEventListener("change", onWide));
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
    <Button :label="t('rSave')" type="submit" :loading="saving" :disabled="!!existing" />
    <p v-if="existing && !saved" class="field-error" role="alert">{{ t("rExists") }}</p>
    <template v-else-if="!existing">
      <p v-if="covers" class="muted">{{ t("rMustCover", { min: fmt(covers.min), max: fmt(covers.max) }) }}</p>
      <p v-if="within" class="muted">{{ t("rMustStayWithin", { min: fmt(within.min), max: fmt(within.max) }) }}</p>
    </template>
    <p v-if="error || errorText" class="field-error" role="alert">{{ errorText || t(error) }}</p>
    <p v-if="saved" class="saved-message" role="status">{{ t("rSaved") }}</p>
  </form>
  <section class="panel">
    <h2>{{ t("rList") }}</h2>
    <p v-if="loadError" class="field-error" role="alert">{{ t("mSaveError") }}</p>
    <p v-else-if="!activeRules.length" class="muted">{{ t("rEmpty") }}</p>
    <template v-else>
      <details v-for="g in activeGroups" :key="g.code" class="rule-group" :open="wide">
        <summary>{{ g.name }} <span class="muted">({{ g.rules.length }})</span></summary>
        <div class="table-wrap">
          <table class="rule-table">
            <thead>
              <tr>
                <th>{{ t("rSeverity") }}</th>
                <th>{{ t("rMin") }}</th>
                <th>{{ t("rMax") }}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in g.rules" :key="r.id">
                <td>
                  <span class="tag" :class="r.severity"
                    ><span class="tag-dot" aria-hidden="true" />{{
                      t("r" + r.severity.charAt(0) + r.severity.slice(1).toLowerCase())
                    }}</span
                  >
                </td>
                <td>{{ r.minThreshold ?? "—" }}</td>
                <td>{{ r.maxThreshold ?? "—" }}</td>
                <td class="rule-action">
                  <Button
                    :label="t('rRemove')"
                    size="small"
                    severity="secondary"
                    outlined
                    type="button"
                    @click="toRemove = r"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </template>
    <details v-if="inactiveRules.length" class="rule-history">
      <summary>{{ t("rHistory", { count: inactiveRules.length }) }}</summary>
      <div v-for="g in inactiveGroups" :key="g.code" class="table-wrap">
        <table class="rule-table muted">
          <caption>
            {{ g.name }}
          </caption>
          <tbody>
            <tr v-for="r in g.rules" :key="r.id">
              <td>
                <span class="tag" :class="r.severity"
                  ><span class="tag-dot" aria-hidden="true" />{{
                    t("r" + r.severity.charAt(0) + r.severity.slice(1).toLowerCase())
                  }}</span
                >
              </td>
              <td>{{ ruleText(r) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </section>
  <Dialog v-model:visible="confirmOpen" modal :header="t('rRemoveTitle')" :style="{ width: '26rem' }">
    <p v-if="toRemove">
      <strong>{{ typeName(toRemove) }}</strong>
      · {{ t("r" + toRemove.severity.charAt(0) + toRemove.severity.slice(1).toLowerCase()) }} · {{ ruleText(toRemove) }}
    </p>
    <p>{{ t("rRemoveConfirm") }}</p>
    <template #footer>
      <Button :label="t('rCancel')" severity="secondary" outlined type="button" @click="toRemove = null" />
      <Button :label="t('rRemove')" type="button" @click="confirmRemove" />
    </template>
  </Dialog>
</template>
<style scoped>
.rule-group {
  margin-top: 1rem;
}
.rule-group > summary {
  cursor: pointer;
  font-weight: 700;
  font-size: 1rem;
  padding: 0.5rem 0;
}
.rule-history {
  margin-top: 1.25rem;
}
.rule-history > summary {
  cursor: pointer;
  font-weight: 600;
}
.table-wrap {
  overflow-x: auto;
}
.rule-table {
  width: 100%;
  border-collapse: collapse;
}
.rule-table caption {
  text-align: left;
  font-weight: 600;
  padding: 0.75rem 0 0.25rem;
}
.rule-table th {
  text-align: left;
  font-size: 0.75rem;
  font-weight: 600;
  color: #5b6b62;
  padding: 0.4rem 0.75rem;
  border-bottom: 1px solid #dfe7e2;
}
.rule-table td {
  padding: 0.55rem 0.75rem;
  border-bottom: 1px solid #edf2ef;
}
.rule-action {
  text-align: right;
  width: 1%;
  white-space: nowrap;
}
@media (min-width: 768px) {
  .rule-group > summary {
    list-style: none;
    pointer-events: none;
  }
  .rule-group > summary::-webkit-details-marker {
    display: none;
  }
}
</style>
