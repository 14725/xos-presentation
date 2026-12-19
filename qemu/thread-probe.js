// SPDX-License-Identifier: GPL-2.0-or-later
// 与 Emscripten 的 pthread 一样，在模块 Worker 中接收共享 Wasm 内存。
self.onmessage = ({ data }) => {
    Atomics.store(new Int32Array(data.buffer), 0, 1);
    self.postMessage('ready');
};
self.onmessageerror = () => self.postMessage('clone-error');
