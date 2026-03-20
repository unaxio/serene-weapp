"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMoodAll = void 0;
const request_1 = __importDefault(require("../utils/request"));
const common_1 = require("../utils/common");
async function getMoodAll() {
    var _a, _b;
    try {
        const response = await request_1.default.get('/mood/all');
        if (response.statusCode !== undefined) {
            return {
                success: response.statusCode === 200,
                message: response.message,
                data: (_a = response.data) !== null && _a !== void 0 ? _a : null,
            };
        }
        return { success: true, data: (_b = response.data) !== null && _b !== void 0 ? _b : null };
    }
    catch (error) {
        (0, common_1.printError)('[API] getMoodAll', error);
        return { success: false, data: null };
    }
}
exports.getMoodAll = getMoodAll;
