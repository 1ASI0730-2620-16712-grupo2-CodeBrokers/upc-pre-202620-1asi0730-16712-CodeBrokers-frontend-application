import { http as api } from "../../shared/infrastructure/http-client.js";

/**
 * Reads the notifications of one recipient, newest first.
 *
 * @param {string} recipientId - User identifier (GUID).
 * @returns {Promise<Object[]>} Notifications.
 */
export async function readNotifications(recipientId) {
    const response = await api.get("/notifications", { params: { recipientId } });
    return [...response.data].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
