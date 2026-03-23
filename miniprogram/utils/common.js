"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authLog = exports.resetAuthLogSequence = exports.printError = exports.debugPrint = void 0;
function debugPrint(...args) {
    console.log(...args);
}
exports.debugPrint = debugPrint;
function printError(...args) {
    console.error(...args);
}
exports.printError = printError;
/** 鉴权链路专用：全局递增序号，便于对照「预期顺序」文档。在 App.onLaunch 开头调用 resetAuthLogSequence()。 */
let authLogSeq = 0;
function resetAuthLogSequence() {
    authLogSeq = 0;
}
exports.resetAuthLogSequence = resetAuthLogSequence;
function authLog(...args) {
    authLogSeq += 1;
    const n = String(authLogSeq).padStart(2, '0');
    console.log(`[auth#${n}]`, ...args);
}
exports.authLog = authLog;
