<script setup>
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import Button from "primevue/button";
import {
  OBSERVATION_MAX_LENGTH,
  readObservation,
  createObservation,
} from "../../infrastructure/alert-observation-api.js";
import { useFormat } from "../../../shared/presentation/format.js";

const props = defineProps({
  alert: { type: Object, required: true },
});
const { t } = useI18n(),
  { date } = useFormat(),
  observation = ref(null),
  text = ref(""),
  error = ref(""),
  saving = ref(false),
  loaded = ref(false);
const draftKey = computed(() => "vitalink.observation-draft." + props.alert.id);
const canWrite = computed(() => props.alert.status === "ATTENDED" && !observation.value);
const length = computed(() => [...text.value.trim()].length);

/** Reads the draft kept in the browser, if any (the browser may block storage). */
function readDraft() {
  try {
    return localStorage.getItem(draftKey.value) ?? "";
  } catch {
    return "";
  }
}

/** Keeps the draft in the browser so it is not lost if saving fails or the page reloads. */
function saveDraft(value) {
  try {
    if (value) localStorage.setItem(draftKey.value, value);
    else localStorage.removeItem(draftKey.value);
  } catch {
    // Storage not available: the draft stays in memory while the page is open.
  }
}

/** Loads the observation of attended or closed alerts. */
async function load() {
  loaded.value = false;
  observation.value = null;
  error.value = "";
  if (props.alert.status !== "ATTENDED" && props.alert.status !== "CLOSED") return;
  try {
    observation.value = await readObservation(props.alert.id);
  } catch {
    error.value = "obsLoadError";
  }
  if (!observation.value) text.value = readDraft();
  loaded.value = true;
}

/** Validates and sends the observation; on error the draft is kept. */
async function submit() {
  error.value = "";
  if (!length.value) return (error.value = "obsRequired");
  if (length.value > OBSERVATION_MAX_LENGTH) return (error.value = "obsTooLong");
  saving.value = true;
  try {
    observation.value = await createObservation(props.alert.id, text.value.trim());
    text.value = "";
    saveDraft("");
  } catch (e) {
    saveDraft(text.value);
    error.value = "obsErrors." + e.code;
  } finally {
    saving.value = false;
  }
}

watch(text, (value) => {
  if (canWrite.value) saveDraft(value);
});
watch(() => [props.alert.id, props.alert.status], load, { immediate: true });
</script>
<template>
  <section v-if="loaded" class="observation" :aria-label="t('obsTitle')">
    <h3 class="small">{{ t("obsTitle") }}</h3>
    <template v-if="observation">
      <p class="observation-text">{{ observation.text }}</p>
      <time class="small muted">{{ date(observation.createdAt) }}</time>
    </template>
    <form v-else-if="canWrite" novalidate @submit.prevent="submit">
      <label class="observation-label"
        >{{ t("obsLabel") }}
        <textarea
          v-model="text"
          rows="3"
          :maxlength="OBSERVATION_MAX_LENGTH"
          :aria-invalid="!!error"
          :aria-describedby="'obs-help-' + alert.id"
        ></textarea>
      </label>
      <p :id="'obs-help-' + alert.id" class="small muted">
        {{ length }}/{{ OBSERVATION_MAX_LENGTH }}
      </p>
      <Button :label="t('obsSave')" icon="pi pi-save" type="submit" :loading="saving" />
    </form>
    <p v-else class="small muted">{{ t("obsNone") }}</p>
    <p v-if="error" class="status-error" role="alert">
      {{ t(error, { max: OBSERVATION_MAX_LENGTH }) }}
    </p>
  </section>
</template>
<style scoped>
.observation {
  display: grid;
  gap: 0.5rem;
  margin-top: 0.75rem;
}
.observation-label {
  display: grid;
  gap: 0.25rem;
}
.observation-label textarea {
  width: 100%;
  resize: vertical;
}
.observation-text {
  white-space: pre-wrap;
}
</style>
