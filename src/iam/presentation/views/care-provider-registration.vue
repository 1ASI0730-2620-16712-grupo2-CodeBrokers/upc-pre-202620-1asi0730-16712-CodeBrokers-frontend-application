<script setup>
import { ref, reactive, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import Button from "primevue/button";
import LanguagePicker from "../../../shared/presentation/components/language-picker.vue";
import Brand from "../../../shared/presentation/components/brand.vue";
import {
  readClinics,
  validateLicense,
  signUpCareProvider,
} from "../../infrastructure/care-provider-registration-api.js";

const { t } = useI18n();
const form = reactive({
  email: "",
  password: "",
  firstName: "",
  lastName: "",
  specialty: "",
  licenseNumber: "",
});
const errors = reactive({}),
  clinics = ref([]),
  workplace = ref("clinic"),
  clinicId = ref(""),
  license = ref(null), // { isValid, reason } of the last validated number
  validating = ref(false),
  saving = ref(false),
  serverError = ref(""),
  done = ref(false);

const blank = (v) => String(v ?? "").trim() === "";
const clear = () => Object.keys(errors).forEach((k) => delete errors[k]);

onMounted(async () => {
  try {
    clinics.value = await readClinics();
  } catch {
    serverError.value = t("prLoadError");
  }
});

// A new license number must be validated again.
watch(
  () => form.licenseNumber,
  () => (license.value = null),
);

/** Calls the simulated license verification. */
async function checkLicense() {
  delete errors.licenseNumber;
  if (!/^\d{4,10}$/.test(form.licenseNumber.trim())) {
    errors.licenseNumber = t("prLicenseFormat");
    return false;
  }
  validating.value = true;
  try {
    license.value = await validateLicense(form.licenseNumber.trim());
    if (!license.value.isValid) errors.licenseNumber = t("prLicenseReasons." + (license.value.reason ?? "NOT_REGISTERED"));
    return license.value.isValid;
  } catch {
    errors.licenseNumber = t("prLoadError");
    return false;
  } finally {
    validating.value = false;
  }
}

/** Validates every field in the browser before sending. */
function validate() {
  clear();
  if (blank(form.email)) errors.email = t("prRequired");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = t("prEmail");
  if (blank(form.password)) errors.password = t("prRequired");
  else if (form.password.length < 8) errors.password = t("prPassword");
  for (const f of ["firstName", "lastName", "specialty"]) {
    if (blank(form[f])) errors[f] = t("prRequired");
  }
  if (blank(form.licenseNumber)) errors.licenseNumber = t("prRequired");
  if (workplace.value === "clinic" && !clinicId.value) errors.clinicId = t("prRequired");
  return !Object.keys(errors).length;
}

/** Sends the registration; the license is validated first if it was not. */
async function submit() {
  serverError.value = "";
  if (!validate()) return;
  if (!license.value?.isValid && !(await checkLicense())) return;
  saving.value = true;
  const res = await signUpCareProvider({
    email: form.email.trim(),
    password: form.password,
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    specialty: form.specialty.trim(),
    licenseNumber: form.licenseNumber.trim(),
    clinicId: workplace.value === "clinic" ? clinicId.value : null,
  });
  saving.value = false;
  if (res.ok) return (done.value = true);
  if (Object.keys(res.fields).length) Object.assign(errors, res.fields);
  serverError.value =
    res.status === 409 ? t("prInUse") : res.status === 400 ? res.title || t("prInvalid") : t("prServerError");
}
</script>
<template>
  <header class="topbar">
    <Brand />
    <div class="header-actions"><LanguagePicker /></div>
  </header>
  <main id="main" tabindex="-1" class="entry">
    <section v-if="done" class="panel state" role="status">
      <h1>{{ t("prDoneTitle") }}</h1>
      <p>{{ t("prDoneCopy") }}</p>
      <RouterLink :to="{ name: 'sign-in' }" class="text-link">{{ t("prGoProfessional") }}</RouterLink>
    </section>
    <form v-else class="panel provider-form" novalidate @submit.prevent="submit">
      <RouterLink :to="{ name: 'sign-in' }" class="text-link back-link">
        <i class="pi pi-arrow-left" aria-hidden="true" /> {{ t("prBackToSignIn") }}
      </RouterLink>
      <h1>{{ t("prTitle") }}</h1>
      <p class="muted">{{ t("prCopy") }}</p>

      <label>{{ t("prEmailLabel") }}<input v-model="form.email" type="email" autocomplete="email" :aria-invalid="!!errors.email" /></label>
      <p v-if="errors.email" class="field-error" role="alert">{{ errors.email }}</p>
      <label>{{ t("prPasswordLabel") }}<input v-model="form.password" type="password" autocomplete="new-password" :aria-invalid="!!errors.password" /></label>
      <p v-if="errors.password" class="field-error" role="alert">{{ errors.password }}</p>
      <label>{{ t("prFirstName") }}<input v-model="form.firstName" type="text" maxlength="100" :aria-invalid="!!errors.firstName" /></label>
      <p v-if="errors.firstName" class="field-error" role="alert">{{ errors.firstName }}</p>
      <label>{{ t("prLastName") }}<input v-model="form.lastName" type="text" maxlength="100" :aria-invalid="!!errors.lastName" /></label>
      <p v-if="errors.lastName" class="field-error" role="alert">{{ errors.lastName }}</p>
      <label>{{ t("prSpecialty") }}<input v-model="form.specialty" type="text" maxlength="100" :aria-invalid="!!errors.specialty" /></label>
      <p v-if="errors.specialty" class="field-error" role="alert">{{ errors.specialty }}</p>

      <label>{{ t("prLicense") }}
        <span class="license-row">
          <input v-model="form.licenseNumber" type="text" inputmode="numeric" maxlength="10" :aria-invalid="!!errors.licenseNumber" />
          <Button :label="t('prValidate')" type="button" outlined :loading="validating" @click="checkLicense" />
        </span>
      </label>
      <p v-if="errors.licenseNumber" class="field-error" role="alert">{{ errors.licenseNumber }}</p>
      <p v-else-if="license?.isValid" class="saved-message" role="status">{{ t("prLicenseValid") }}</p>

      <fieldset class="workplace">
        <legend>{{ t("prWorkplace") }}</legend>
        <label class="check"><input v-model="workplace" type="radio" value="clinic" /> {{ t("prClinic") }}</label>
        <label class="check"><input v-model="workplace" type="radio" value="independent" /> {{ t("prIndependent") }}</label>
      </fieldset>
      <template v-if="workplace === 'clinic'">
        <label>{{ t("prClinicSelect") }}
          <select v-model="clinicId" :aria-invalid="!!errors.clinicId">
            <option value="">—</option>
            <option v-for="c in clinics" :key="c.id" :value="c.id">{{ c.name }} · {{ c.district }}</option>
          </select></label>
        <p v-if="errors.clinicId" class="field-error" role="alert">{{ errors.clinicId }}</p>
      </template>

      <p v-if="serverError" class="field-error" role="alert">{{ serverError }}</p>
      <Button :label="t('prSubmit')" type="submit" :loading="saving" />
      <p class="register-footer">
        <RouterLink :to="{ name: 'sign-in' }" class="text-link">{{ t("gHaveAccount") }}</RouterLink>
      </p>
    </form>
  </main>
</template>
<style scoped>
.provider-form {
  display: grid;
  gap: 0.75rem;
  max-width: 40rem;
  margin: 0 auto;
}
.provider-form label {
  display: grid;
  gap: 0.25rem;
}
.provider-form .check {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.provider-form .check input {
  width: auto;
  min-height: 0;
  padding: 0;
  margin: 0;
  flex: none;
}
.license-row {
  display: flex;
  gap: 0.5rem;
}
.license-row input {
  flex: 1;
}
.workplace {
  border: 0;
  padding: 0;
  display: grid;
  gap: 0.25rem;
}
</style>
