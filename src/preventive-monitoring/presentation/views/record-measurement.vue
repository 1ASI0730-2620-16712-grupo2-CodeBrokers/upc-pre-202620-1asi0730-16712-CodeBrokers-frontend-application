<script setup>
import { ref, computed } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import Button from "primevue/button";
import { MEASUREMENT_TYPES, createHealthRecord } from "../../infrastructure/measurement-api.js";

const route = useRoute(),
  { t } = useI18n(),
  role = computed(() => route.meta.role),
  patientId = computed(() => route.params.id || route.query.patient || ""),
  code = ref("HEART_RATE"),
  value = ref(""),
  note = ref(""),
  error = ref(""),
  saved = ref(false),
  saving = ref(false),
  current = computed(() => MEASUREMENT_TYPES.find((m) => m.code === code.value));

/**
 * Validates the typed value against the range of the selected measurement.
 *
 * @returns {string} Translation key of the error, or an empty string.
 */
function validate() {
  if (!patientId.value) return "mNoPatient";
  if (String(value.value).trim() === "" || Number.isNaN(Number(value.value))) return "mValueRequired";
  const n = Number(value.value);
  if (n < current.value.min || n > current.value.max) return "mValueRange";
  return "";
}

/** Sends the measurement to the backend. */
async function submit() {
  saved.value = false;
  error.value = validate();
  if (error.value) return;
  saving.value = true;
  try {
    await createHealthRecord(patientId.value, {
      recordTypeCode: code.value,
      value: Number(value.value),
      note: note.value.trim(),
      source: role.value === "family" ? "FAMILY_CAREGIVER" : "CARE_PROVIDER",
    });
    saved.value = true;
    value.value = "";
    note.value = "";
  } catch (e) {
    error.value = e.response?.status === 400 ? "mValueRange" : "mSaveError";
  } finally {
    saving.value = false;
  }
}
</script>
<template>
  <RouterLink
    :to="role === 'family' ? '/family' : '/professional/patients/' + patientId + '/history'"
    class="text-link back-link"
    >← {{ t("mBack") }}</RouterLink
  >
  <div class="page-heading">
    <div>
      <h1>{{ t("mTitle") }}</h1>
      <p class="muted">{{ t("mCopy") }}</p>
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
    <label
      >{{ t("mValue") }} ({{ current.unit }})
      <input
        v-model="value"
        type="number"
        step="any"
        inputmode="decimal"
        :aria-invalid="!!error"
        aria-describedby="m-error"
    /></label>
    <label
      >{{ t("mNote") }}
      <input v-model="note" type="text" maxlength="500"
    /></label>
    <Button :label="t('mSave')" type="submit" :loading="saving" />
    <p v-if="error" id="m-error" class="field-error" role="alert">
      {{ t(error, { min: current.min, max: current.max, unit: current.unit }) }}
    </p>
    <p v-if="saved" class="saved-message" role="status">{{ t("mSaved") }}</p>
  </form>
</template>
