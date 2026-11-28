<script setup>
import { ref, reactive, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import Button from "primevue/button";
import LanguagePicker from "../../../shared/presentation/components/language-picker.vue";
import Brand from "../../../shared/presentation/components/brand.vue";
import {
  readClinics,
  readCareProviders,
  registerFamilyCaregiver,
} from "../../infrastructure/registration-api.js";

const { t } = useI18n();
const router = useRouter();
const goSignIn = () => router.replace({ name: "sign-in" });
const step = ref(1),
  saving = ref(false),
  done = ref(false),
  result = ref(null),
  serverError = ref(""),
  errors = reactive({}),
  clinics = ref([]),
  providers = ref([]),
  serviceType = ref("clinic"),
  clinicId = ref(""),
  careProviderId = ref("");
const form = reactive({
  email: "",
  password: "",
  firstName: "",
  lastName: "",
  patient: { firstName: "", lastName: "", birthDate: "", street: "", district: "", city: "" },
  measurements: { heartRate: "", oxygenSaturation: "", glucose: "", systolicPressure: "", diastolicPressure: "" },
  authorizationAccepted: false,
});
const MEASURES = [
  { key: "heartRate", label: "heartRate", unit: "bpm" },
  { key: "oxygenSaturation", label: "oxygen", unit: "%" },
  { key: "glucose", label: "glucose", unit: "mg/dL" },
  { key: "systolicPressure", label: "bloodPressure", unit: "mmHg" },
  { key: "diastolicPressure", label: "bloodPressureDiastolic", unit: "mmHg" },
];
const STEP1_FIELDS = ["email", "password", "firstName", "lastName"];

const required = () => t("gRequired");
const blank = (v) => String(v ?? "").trim() === "";
const clear = () => Object.keys(errors).forEach((k) => delete errors[k]);

/** Loads the clinics catalog once when the second step opens. */
async function loadClinics() {
  if (clinics.value.length) return;
  try {
    clinics.value = await readClinics();
  } catch {
    serverError.value = t("gLoadError");
  }
}

/** Loads the care providers that match the chosen service type. */
async function loadProviders() {
  providers.value = [];
  careProviderId.value = "";
  const independent = serviceType.value === "independent";
  if (!independent && !clinicId.value) return;
  try {
    providers.value = await readCareProviders({ independent, clinicId: clinicId.value });
  } catch {
    serverError.value = t("gLoadError");
  }
}
watch([serviceType, clinicId], loadProviders);

/** Validates the caregiver data of the first step. */
function validateStep1() {
  clear();
  if (blank(form.email)) errors.email = required();
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = t("gEmail");
  if (blank(form.password)) errors.password = required();
  else if (form.password.length < 8) errors.password = t("gPassword");
  if (blank(form.firstName)) errors.firstName = required();
  if (blank(form.lastName)) errors.lastName = required();
  return !Object.keys(errors).length;
}

/** Validates the patient, provider and measurements of the second step. */
function validateStep2() {
  clear();
  const p = form.patient;
  if (blank(p.firstName)) errors["patient.firstName"] = required();
  if (blank(p.lastName)) errors["patient.lastName"] = required();
  if (blank(p.birthDate)) errors["patient.birthDate"] = required();
  else if (new Date(p.birthDate) > new Date()) errors["patient.birthDate"] = t("gBirthDate");
  if (blank(p.street)) errors["patient.street"] = required();
  if (blank(p.district)) errors["patient.district"] = required();
  if (blank(p.city)) errors["patient.city"] = required();
  if (serviceType.value === "clinic" && !clinicId.value) errors.clinicId = required();
  if (!careProviderId.value) errors.careProviderId = required();
  for (const m of MEASURES) {
    const v = form.measurements[m.key];
    if (blank(v) || Number.isNaN(Number(v))) errors["measurements." + m.key] = t("gMeasure");
  }
  const { systolicPressure: s, diastolicPressure: d } = form.measurements;
  if (!errors["measurements.systolicPressure"] && !errors["measurements.diastolicPressure"] && Number(s) <= Number(d)) {
    errors["measurements.systolicPressure"] = t("gPressureOrder");
  }
  if (!form.authorizationAccepted) errors.authorizationAccepted = t("gAuthorization");
  return !Object.keys(errors).length;
}

/** Moves to the patient step. */
function next() {
  serverError.value = "";
  if (validateStep1()) {
    step.value = 2;
    loadClinics();
  }
}

/** Sends the whole registration and maps backend field errors back to the form. */
async function submit() {
  serverError.value = "";
  if (!validateStep2()) return;
  saving.value = true;
  const m = form.measurements;
  const res = await registerFamilyCaregiver({
    email: form.email.trim(),
    password: form.password,
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    patient: { ...form.patient },
    careProviderId: careProviderId.value,
    measurements: {
      heartRate: Number(m.heartRate),
      oxygenSaturation: Number(m.oxygenSaturation),
      glucose: Number(m.glucose),
      systolicPressure: Number(m.systolicPressure),
      diastolicPressure: Number(m.diastolicPressure),
    },
    authorizationAccepted: form.authorizationAccepted,
  });
  saving.value = false;
  if (res.ok) {
    result.value = res.data;
    done.value = true;
    return;
  }
  clear();
  if (res.status === 409) {
    errors.email = t("gEmailInUse");
    step.value = 1;
  } else if (res.status === 400 && Object.keys(res.fields).length) {
    Object.assign(errors, res.fields);
    if (Object.keys(res.fields).some((f) => STEP1_FIELDS.includes(f))) step.value = 1;
  } else {
    serverError.value = t("gServerError");
  }
}
const alertsCreated = computed(() => result.value?.alertsCreated ?? 0);
</script>
<template>
  <header class="topbar">
    <Brand />
    <div class="header-actions"><LanguagePicker /></div>
  </header>
  <main id="main" tabindex="-1" class="entry">
    <section v-if="done" class="panel state" role="status">
      <h1>{{ t("gDoneTitle") }}</h1>
      <p>{{ t("gDoneCopy") }}</p>
      <p v-if="alertsCreated" class="notice">{{ t("gAlertsCreated", { n: alertsCreated }) }}</p>
      <Button :label="t('gGoSignIn')" type="button" @click="goSignIn" />
    </section>
    <form v-else class="panel register-form" novalidate @submit.prevent="step === 1 ? next() : submit()">
      <p class="eyebrow">{{ t("gStep", { n: step, total: 2 }) }}</p>
      <h1>{{ step === 1 ? t("gTitle1") : t("gTitle2") }}</h1>
      <template v-if="step === 1">
        <label>{{ t("gEmailLabel") }}<input v-model="form.email" type="email" autocomplete="email" :aria-invalid="!!errors.email" /></label>
        <p v-if="errors.email" class="field-error" role="alert">{{ errors.email }}</p>
        <label>{{ t("gPasswordLabel") }}<input v-model="form.password" type="password" autocomplete="new-password" :aria-invalid="!!errors.password" /></label>
        <p v-if="errors.password" class="field-error" role="alert">{{ errors.password }}</p>
        <label>{{ t("gFirstName") }}<input v-model="form.firstName" type="text" maxlength="100" :aria-invalid="!!errors.firstName" /></label>
        <p v-if="errors.firstName" class="field-error" role="alert">{{ errors.firstName }}</p>
        <label>{{ t("gLastName") }}<input v-model="form.lastName" type="text" maxlength="100" :aria-invalid="!!errors.lastName" /></label>
        <p v-if="errors.lastName" class="field-error" role="alert">{{ errors.lastName }}</p>
        <Button :label="t('gNext')" type="submit" />
        <p><RouterLink :to="{ name: 'sign-in' }" class="text-link">{{ t("gHaveAccount") }}</RouterLink></p>
      </template>
      <template v-else>
        <h2>{{ t("gPatientData") }}</h2>
        <label>{{ t("gFirstName") }}<input v-model="form.patient.firstName" type="text" maxlength="100" /></label>
        <p v-if="errors['patient.firstName']" class="field-error" role="alert">{{ errors["patient.firstName"] }}</p>
        <label>{{ t("gLastName") }}<input v-model="form.patient.lastName" type="text" maxlength="100" /></label>
        <p v-if="errors['patient.lastName']" class="field-error" role="alert">{{ errors["patient.lastName"] }}</p>
        <label>{{ t("gBirthDate") }}<input v-model="form.patient.birthDate" type="date" /></label>
        <p v-if="errors['patient.birthDate']" class="field-error" role="alert">{{ errors["patient.birthDate"] }}</p>
        <label>{{ t("gStreet") }}<input v-model="form.patient.street" type="text" maxlength="150" /></label>
        <p v-if="errors['patient.street']" class="field-error" role="alert">{{ errors["patient.street"] }}</p>
        <label>{{ t("gDistrict") }}<input v-model="form.patient.district" type="text" maxlength="100" /></label>
        <p v-if="errors['patient.district']" class="field-error" role="alert">{{ errors["patient.district"] }}</p>
        <label>{{ t("gCity") }}<input v-model="form.patient.city" type="text" maxlength="100" /></label>
        <p v-if="errors['patient.city']" class="field-error" role="alert">{{ errors["patient.city"] }}</p>

        <h2>{{ t("gService") }}</h2>
        <label><input v-model="serviceType" type="radio" value="clinic" /> {{ t("gClinic") }}</label>
        <label><input v-model="serviceType" type="radio" value="independent" /> {{ t("gIndependent") }}</label>
        <template v-if="serviceType === 'clinic'">
          <label>{{ t("gClinicSelect") }}
            <select v-model="clinicId">
              <option value="">—</option>
              <option v-for="c in clinics" :key="c.id" :value="c.id">{{ c.name }} · {{ c.district }}</option>
            </select></label>
          <p v-if="errors.clinicId" class="field-error" role="alert">{{ errors.clinicId }}</p>
        </template>
        <label>{{ t("gProvider") }}
          <select v-model="careProviderId">
            <option value="">—</option>
            <option v-for="p in providers" :key="p.id" :value="p.id">{{ p.firstName }} {{ p.lastName }} · {{ p.specialty }}</option>
          </select></label>
        <p v-if="errors.careProviderId" class="field-error" role="alert">{{ errors.careProviderId }}</p>

        <h2>{{ t("gMeasures") }}</h2>
        <template v-for="m in MEASURES" :key="m.key">
          <label>{{ t("types." + m.label) }} ({{ m.unit }})
            <input v-model="form.measurements[m.key]" type="number" step="any" inputmode="decimal" /></label>
          <p v-if="errors['measurements.' + m.key]" class="field-error" role="alert">{{ errors["measurements." + m.key] }}</p>
        </template>

        <label class="check"><input v-model="form.authorizationAccepted" type="checkbox" /> {{ t("gAuthorizationLabel") }}</label>
        <p v-if="errors.authorizationAccepted" class="field-error" role="alert">{{ errors.authorizationAccepted }}</p>
        <p v-if="serverError" class="field-error" role="alert">{{ serverError }}</p>
        <div class="form-actions">
          <Button :label="t('gBack')" type="button" severity="secondary" outlined @click="step = 1" />
          <Button :label="t('gSubmit')" type="submit" :loading="saving" />
        </div>
      </template>
    </form>
  </main>
</template>
<style scoped>
.register-form {
  display: grid;
  gap: 0.75rem;
  max-width: 40rem;
  margin: 0 auto;
}
.register-form label {
  display: grid;
  gap: 0.25rem;
}
.register-form .check {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.form-actions {
  display: flex;
  gap: 0.75rem;
}
</style>
