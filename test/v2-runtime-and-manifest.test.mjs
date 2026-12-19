import test from 'node:test';
import assert from 'node:assert/strict';
import {
  selectPhocinaeRuntimeTier,
  verifyModelManifestSha256,
  checkInt8QuantizationRegression,
  evaluatePhocinaeGrayZone,
} from '../lib/v2-runtime-and-manifest.mjs';

test('selectPhocinaeRuntimeTier rejects onnxruntime-node and defaults to wasm-simd or sidecar', () => {
  assert.equal(selectPhocinaeRuntimeTier({ requestedBackend: 'onnxruntime-node' }).allowed, false);
  assert.equal(selectPhocinaeRuntimeTier({ requestedBackend: 'auto', sidecarAvailable: false }).tier, 'wasm-simd-default');
  assert.equal(selectPhocinaeRuntimeTier({ requestedBackend: 'auto', sidecarAvailable: true }).tier, 'isolated-sidecar');
});

test('verifyModelManifestSha256 detects missing or tampered model weights', () => {
  const manifest = { files: [{ name: 'largha-150m.onnx', sha256: 'abc123' }] };
  assert.equal(verifyModelManifestSha256(manifest, { 'largha-150m.onnx': 'ABC123' }).verified, true);
  assert.equal(verifyModelManifestSha256(manifest, { 'largha-150m.onnx': 'deadbeef' }).verified, false);
});

test('checkInt8QuantizationRegression and evaluatePhocinaeGrayZone enforce safety thresholds', () => {
  assert.equal(checkInt8QuantizationRegression({ fp32FalseAcceptRate: 0.02, int8FalseAcceptRate: 0.025 }).passed, true);
  assert.equal(checkInt8QuantizationRegression({ fp32FalseAcceptRate: 0.02, int8FalseAcceptRate: 0.05 }).passed, false);

  assert.equal(evaluatePhocinaeGrayZone(0.1).action, 'allow');
  assert.equal(evaluatePhocinaeGrayZone(0.5).action, 'escalate');
  assert.equal(evaluatePhocinaeGrayZone(0.85).action, 'deny');
});
