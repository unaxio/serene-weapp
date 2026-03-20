"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.printError = exports.debugPrint = void 0;
function debugPrint(...args) {
    console.log(...args);
}
exports.debugPrint = debugPrint;
function printError(...args) {
    console.error(...args);
}
exports.printError = printError;
