import { http as api } from "../../shared/infrastructure/http-client.js";
import { DEMO_PROFESSIONAL_ID } from "../../alerting/infrastructure/demo-actors.js";


/** Measurement types that can be registered by hand, with their catalog code and unit. */
export const MEASUREMENT_TYPES = [
    { code: "HEART_RATE", key: "heartRate", unit: "bpm", min: 20, max: 250 },
    { code: "OXYGEN_SATURATION", key: "oxygen", unit: "%", min: 50, max: 100 },
    { code: "GLUCOSE", key: "glucose", unit: "mg/dL", min: 20, max: 600 },
    { code: "BLOOD_PRESSURE", key: "bloodPressure", unit: "mmHg", min: 40, max: 300 },
    { code: "BLOOD_PRESSURE_DIASTOLIC", key: "bloodPressureDiastolic", unit: "mmHg", min: 20, max: 200 },
];

/**
 * Registers one health measurement of an older adult.
 *
 * @param {string} olderAdultId - Older adult identifier (GUID).
 * @param {{recordTypeCode: string, value: number, note?: string, source: string}} data - Measurement data.
 * @returns {Promise<Object>} Created health record.
 */
export async function createHealthRecord(olderAdultId, data) {
    const type = MEASUREMENT_TYPES.find((m) => m.code === data.recordTypeCode);
    const response = await api.post(`/older-adults/${olderAdultId}/health-records`, {
        recordTypeCode: data.recordTypeCode,
        measurementValue: data.value,
        unit: type?.unit ?? null,
        note: data.note || null,
        source: data.source,
        // TODO: replace with the signed-in user once authentication is available (VTL-79).
        recordedBy: DEMO_PROFESSIONAL_ID,
    });
    return response.data;
}

/**
 * Reads the monitoring rules of one older adult.
 *
 * @param {string} olderAdultId - Older adult identifier (GUID).
 * @returns {Promise<Object[]>} Monitoring rules.
 */
export async function readMonitoringRules(olderAdultId) {
    const response = await api.get(`/monitoring-rules/older-adult/${olderAdultId}`);
    return response.data;
}

/**
 * Creates an active monitoring rule.
 *
 * @param {Object} rule - Rule data (olderAdultId, recordTypeCode, minThreshold, maxThreshold, severity).
 * @returns {Promise<Object>} Created rule.
 */
export async function createMonitoringRule(rule) {
    const response = await api.post("/monitoring-rules", rule);
    return response.data;
}

/**
 * Removes (deactivates) a monitoring rule. The rule stays in the history as inactive.
 *
 * @param {string} ruleId - Rule identifier (GUID).
 * @returns {Promise<void>}
 */
export async function deleteMonitoringRule(ruleId) {
    await api.delete(`/monitoring-rules/${ruleId}`);
}
