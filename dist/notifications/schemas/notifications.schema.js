"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationSchema = void 0;
const mongoose_1 = require("mongoose");
exports.NotificationSchema = new mongoose_1.Schema({
    recipient_id: { type: String, required: true },
    book_id: { type: String, required: false },
    created_at: { type: Date, default: Date.now },
    user_id: { type: String, required: true },
    messageType: { type: String, required: true },
});
exports.NotificationSchema.index({ recipient_id: 1, user_id: 1, book_id: 1, messageType: 1 }, { unique: true, name: 'unique_notification_constraint' });
//# sourceMappingURL=notifications.schema.js.map